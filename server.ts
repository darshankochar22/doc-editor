import { createServer } from 'http';
import { Server } from 'socket.io';
import { Operation, User, ServerToClientEvents, ClientToServerEvents } from './lib/types.js';

const httpServer = createServer();
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: {
    origin: process.env.NODE_ENV === 'production' 
      ? process.env.NEXT_PUBLIC_APP_URL 
      : 'http://localhost:3000',
    methods: ['GET', 'POST']
  }
});

// In-memory state
let documentText = '';
const operations: Operation[] = [];
const users: Map<string, User> = new Map();

// Compare vector clocks: returns 1 if v1 > v2, -1 if v1 < v2, 0 if concurrent
const compareVectors = (v1: number[], v2: number[]): number => {
  const maxLength = Math.max(v1.length, v2.length);
  let v1Greater = false;
  let v2Greater = false;
  
  for (let i = 0; i < maxLength; i++) {
    const val1 = v1[i] || 0;
    const val2 = v2[i] || 0;
    if (val1 > val2) v1Greater = true;
    if (val2 > val1) v2Greater = true;
  }
  
  if (v1Greater && !v2Greater) return 1;  // v1 happens before v2
  if (v2Greater && !v1Greater) return -1; // v2 happens before v1
  return 0; // concurrent events
};

// Merge two vector clocks by taking maximum of each position
const mergeVectors = (v1: number[], v2: number[]): number[] => {
  const maxLength = Math.max(v1.length, v2.length);
  const merged: number[] = [];
  for (let i = 0; i < maxLength; i++) {
    merged[i] = Math.max(v1[i] || 0, v2[i] || 0);
  }
  return merged;
};


const detectConflicts = (newOp: Operation): void => {
  operations.forEach(existingOp => {
    const comparison = compareVectors(newOp.vector, existingOp.vector);
    
    if (comparison === 0 && newOp.userId !== existingOp.userId) {
      const conflict = {
        id: `conflict_${newOp.id}_${existingOp.id}`,
        op1: existingOp,
        op2: newOp,
        timestamp: Date.now()
      };
      
      io.emit('conflictDetected', conflict);
    }
  });
};

io.on('connection', (socket) => {
  console.log(`User connected: ${socket.id}`);

  socket.on('joinDocument', (user) => {
    const allUsers = Array.from(users.values());
    
    // Assign consistent vector clock index based on sorted user IDs
    const sortedUserIds = [...allUsers.map(u => u.id), user.id].sort((a, b) => a.localeCompare(b));
    const userIndex = sortedUserIds.indexOf(user.id);
    
    // Ensure vector clock is properly sized for all users
    const vectorSize = Math.max(sortedUserIds.length, user.vector.length);
    const normalizedVector = Array(vectorSize).fill(0);
    for (let i = 0; i < Math.min(user.vector.length, vectorSize); i++) {
      normalizedVector[i] = user.vector[i] || 0;
    }
    
    const userWithSocket = { 
      ...user, 
      socketId: socket.id,
      vector: normalizedVector
    };
    users.set(socket.id, userWithSocket);
    
    // Update all existing users' vector sizes to accommodate new user
    users.forEach((existingUser, socketId) => {
      if (existingUser.id !== user.id) {
        const existingVector = existingUser.vector || [];
        const extendedVector = Array(vectorSize).fill(0);
        for (let i = 0; i < existingVector.length; i++) {
          extendedVector[i] = existingVector[i];
        }
        users.set(socketId, { ...existingUser, vector: extendedVector });
      }
    });
    
    // Send initial state to new user
    socket.emit('initialState', {
      users: Array.from(users.values()),
      documentText,
      operations
    });
    
    // Notify others
    socket.broadcast.emit('userJoined', userWithSocket);
    
    console.log(`${user.name} joined the document with vector index ${userIndex}`);
  });

  socket.on('sendOperation', (operation) => {
    // Store operation
    operations.push(operation);
    
    // Update document content
    documentText = operation.content;
    
    // Update sender's vector clock
    const sender = users.get(socket.id);
    if (sender) {
      sender.vector = operation.vector;
      users.set(socket.id, sender);
    }
    
    // CRITICAL: Merge vector clocks for ALL users when receiving an operation
    // This ensures all clients see the same logical time progression
    users.forEach((user, socketId) => {
      if (user.id !== operation.userId) {
        // Merge the received operation's vector clock with each user's clock
        const mergedVector = mergeVectors(user.vector, operation.vector);
        users.set(socketId, { ...user, vector: mergedVector });
      }
    });
    
    // Detect conflicts (concurrent operations) before broadcasting
    detectConflicts(operation);
    
    // Broadcast to all clients with updated user list
    io.emit('documentUpdate', operation);
    io.emit('usersUpdated', Array.from(users.values()));
    
    // Log vector clock info
    const lamportTime = Math.max(...operation.vector);
    console.log(`Operation from ${operation.userId}: ${operation.type} | Vector: [${operation.vector.join(',')}] | Lamport: ${lamportTime}`);
  });

  socket.on('userTyping', (isTyping) => {
    const user = users.get(socket.id);
    if (user) {
      user.isTyping = isTyping;
      users.set(socket.id, user);
      socket.broadcast.emit('userTyping', user.id, isTyping);
    }
  });

  socket.on('leaveDocument', () => {
    const user = users.get(socket.id);
    if (user) {
      users.delete(socket.id);
      io.emit('userLeft', user.id);
      console.log(`${user.name} left the document`);
    }
  });

  socket.on('disconnect', () => {
    const user = users.get(socket.id);
    if (user) {
      users.delete(socket.id);
      io.emit('userLeft', user.id);
      console.log(`${user.name} left the document`);
    }
  });
});

const PORT = process.env.SOCKET_PORT || 3001;

httpServer.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`❌ Port ${PORT} is already in use.`);
    console.error(`   Please stop the process using port ${PORT} or use a different port.`);
    console.error(`   To find the process: lsof -ti:${PORT}`);
    console.error(`   To kill it: kill -9 $(lsof -ti:${PORT})`);
    process.exit(1);
  } else {
    console.error('❌ Server error:', error);
    process.exit(1);
  }
});

httpServer.listen(PORT, () => {
  console.log(`✅ Socket.IO server running on port ${PORT}`);
});