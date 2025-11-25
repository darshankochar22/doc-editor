'use client';

import React, { useState, useRef, useEffect } from 'react';
import { FileText, Users, Clock, AlertCircle, Bold, Italic, Underline, Printer, Undo, Redo, BarChart3, TrendingUp } from 'lucide-react';
import { initSocket } from '@/lib/socket';
import { User, Operation, Conflict } from '@/lib/types';
import type { Socket } from 'socket.io-client';
import VectorClockVisualization from './VectorClockVisualization';
import LamportClockVisualization from './LamportClockVisualization';

const COLORS = ['#3b82f6', '#10b981', '#8b5cf6', '#f59e0b', '#ef4444'];

const DocumentEditor: React.FC = () => {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [documentText, setDocumentText] = useState('');
  const [operations, setOperations] = useState<Operation[]>([]);
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [showDebugPanel, setShowDebugPanel] = useState(false);
  const [visualizationMode, setVisualizationMode] = useState<'both' | 'vector' | 'lamport'>('both');
  const [userName, setUserName] = useState('');
  const [joined, setJoined] = useState(false);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const currentUserRef = useRef<User | null>(null);

  // Merge vector clocks by taking max of each position (defined early for use in useEffect)
  const mergeVectors = (v1: number[], v2: number[]): number[] => {
    const maxLength = Math.max(v1.length, v2.length);
    const merged: number[] = [];
    for (let i = 0; i < maxLength; i++) {
      merged[i] = Math.max(v1[i] || 0, v2[i] || 0);
    }
    return merged;
  };

  useEffect(() => {
    const socketInstance = initSocket();
    
    // Set socket and connection state
    setSocket(socketInstance);
    setConnected(socketInstance.connected);

    const handleConnect = () => {
      console.log('Connected to server');
      setConnected(true);
    };

    const handleDisconnect = () => {
      console.log('Disconnected from server');
      setConnected(false);
    };

    const handleInitialState = ({ users, documentText, operations }: { 
      users: User[]; 
      documentText: string; 
      operations: Operation[] 
    }) => {
      setUsers(users);
      setDocumentText(documentText);
      setOperations(operations);
    };

    const handleUserJoined = (user: User) => {
      setUsers(prev => {
        // Check if user already exists
        const exists = prev.some(u => u.id === user.id);
        if (exists) {
          return prev.map(u => u.id === user.id ? user : u);
        }
        return [...prev, user];
      });
    };

    const handleUserLeft = (userId: string) => {
      setUsers(prev => prev.filter(u => u.id !== userId));
    };

    const handleDocumentUpdate = (operation: Operation) => {
      // Only update text if it's not from current user to avoid double updates
      if (operation.userId !== currentUserRef.current?.id) {
        setDocumentText(operation.content);
      }
      setOperations(prev => [...prev, operation]);
      
      // CRITICAL: Merge vector clocks for all users
      setUsers(prev => {
        const mergedUsers = prev.map(u => {
          if (u.id === operation.userId) {
            // Update sender's vector to the operation's vector
            return { ...u, vector: operation.vector };
          } else {
            // Merge other users' vectors with the received operation's vector
            const mergedVector = mergeVectors(u.vector, operation.vector);
            return { ...u, vector: mergedVector };
          }
        });
        
        // Update current user's vector if not the sender
        if (currentUserRef.current && currentUserRef.current.id !== operation.userId) {
          const updatedCurrentUser = {
            ...currentUserRef.current,
            vector: mergeVectors(currentUserRef.current.vector, operation.vector)
          };
          currentUserRef.current = updatedCurrentUser;
          setCurrentUser(updatedCurrentUser);
        }
        
        return mergedUsers;
      });
    };

    const handleUsersUpdated = (updatedUsers: User[]) => {
      setUsers(updatedUsers);
      // Update current user if in the list
      const updatedCurrent = updatedUsers.find(u => u.id === currentUser?.id);
      if (updatedCurrent) {
        setCurrentUser(updatedCurrent);
        currentUserRef.current = updatedCurrent;
      }
    };

    const handleUserTyping = (userId: string, isTyping: boolean) => {
      setUsers(prev => prev.map(u => 
        u.id === userId ? { ...u, isTyping } : u
      ));
    };

    const handleConflictDetected = (conflict: Conflict) => {
      setConflicts(prev => [...prev, conflict]);
      setTimeout(() => {
        setConflicts(prev => prev.filter(c => c.id !== conflict.id));
      }, 5000);
    };

    socketInstance.on('connect', handleConnect);
    socketInstance.on('disconnect', handleDisconnect);
    socketInstance.on('initialState', handleInitialState);
    socketInstance.on('userJoined', handleUserJoined);
    socketInstance.on('userLeft', handleUserLeft);
    socketInstance.on('documentUpdate', handleDocumentUpdate);
    socketInstance.on('userTyping', handleUserTyping);
    socketInstance.on('conflictDetected', handleConflictDetected);
    socketInstance.on('usersUpdated', handleUsersUpdated);

    return () => {
      socketInstance.off('connect', handleConnect);
      socketInstance.off('disconnect', handleDisconnect);
      socketInstance.off('initialState', handleInitialState);
      socketInstance.off('userJoined', handleUserJoined);
      socketInstance.off('userLeft', handleUserLeft);
      socketInstance.off('documentUpdate', handleDocumentUpdate);
      socketInstance.off('userTyping', handleUserTyping);
      socketInstance.off('conflictDetected', handleConflictDetected);
      socketInstance.off('usersUpdated', handleUsersUpdated);
    };
  }, []);

  // Keep ref in sync with currentUser state
  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  // Add ESC key handler for closing full-screen visualization
  useEffect(() => {
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && showDebugPanel) {
        setShowDebugPanel(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [showDebugPanel]);

  const joinDocument = () => {
    if (!socket || !userName.trim()) return;

    const userIndex = users.length;
    const newUser: User = {
      id: `user_${Date.now()}`,
      name: userName,
      color: COLORS[userIndex % COLORS.length],
      avatar: userName.charAt(0).toUpperCase(),
      vector: Array(10).fill(0),
      cursorPos: 0,
      isTyping: false
    };

    setCurrentUser(newUser);
    currentUserRef.current = newUser;
    
    // Ensure socket is connected before joining
    if (!socket.connected) {
      socket.connect();
      socket.once('connect', () => {
        socket!.emit('joinDocument', newUser);
        setJoined(true);
      });
    } else {
      socket.emit('joinDocument', newUser);
      setJoined(true);
    }
  };

  // Get consistent user index based on sorted user IDs (same logic as server)
  const getUserIndex = (userId: string): number => {
    const allUsers = currentUser 
      ? [currentUser, ...users.filter(u => u.id !== currentUser.id)]
      : users;
    const sortedUsers = [...allUsers].sort((a, b) => a.id.localeCompare(b.id));
    const index = sortedUsers.findIndex(u => u.id === userId);
    return index >= 0 ? index : sortedUsers.length;
  };

  // Increment vector clock: increment this user's position in the vector
  const incrementVector = (userId: string, currentVector: number[]): number[] => {
    const newVector = [...currentVector];
    const userIndex = getUserIndex(userId);
    
    // Ensure vector is large enough
    while (newVector.length <= userIndex) {
      newVector.push(0);
    }
    
    // Increment this user's position in the vector clock
    newVector[userIndex] = (newVector[userIndex] || 0) + 1;
    
    return newVector;
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (!socket || !currentUser) return;

    const newText = e.target.value;
    const oldText = documentText;
    
    if (newText === oldText) return;

    const newVector = incrementVector(currentUser.id, currentUser.vector);
    
    const operation: Operation = {
      id: `op_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      userId: currentUser.id,
      type: newText.length > oldText.length ? 'insert' : 'delete',
      position: Math.min(oldText.length, newText.length),
      content: newText,
      oldContent: oldText,
      vector: newVector,
      timestamp: Date.now(),
      lamport: Math.max(...newVector)
    };

    setDocumentText(newText);
    const updatedUser = { ...currentUser, vector: newVector };
    setCurrentUser(updatedUser);
    currentUserRef.current = updatedUser;
    socket.emit('sendOperation', operation);

    // Handle typing indicator
    socket.emit('userTyping', true);
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit('userTyping', false);
    }, 1000);
  };

  if (!joined) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full">
          <div className="text-center mb-6">
            <FileText className="w-16 h-16 text-blue-600 mx-auto mb-4" />
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              Distributed Document Editor
            </h1>
            <p className="text-gray-600">
              Real-time collaboration with Vector Clocks
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Your Name
              </label>
              <input
                type="text"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && joinDocument()}
                placeholder="Enter your name..."
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-gray-900 placeholder:text-gray-400"
              />
            </div>

            <button
              onClick={joinDocument}
              disabled={!userName.trim() || !socket}
              className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
            >
              Join Document
            </button>

            <div className="flex items-center justify-center gap-2 text-sm">
              <div className={`w-2 h-2 rounded-full ${connected ? 'bg-green-500' : 'bg-red-500'}`}></div>
              <span className="text-gray-600">
                {connected ? 'Server Connected' : 'Connecting to server...'}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="px-4 py-3">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3">
              <FileText className="w-10 h-10 text-blue-600" />
              <div>
                <div className="flex items-center gap-2">
                  <input 
                    type="text" 
                    defaultValue="Distributed Document Demo"
                    className="text-lg font-normal border-none outline-none hover:border-b hover:border-gray-300 px-1"
                  />
                  <Clock className="w-4 h-4 text-gray-400" />
                </div>
                <div className="flex gap-4 text-sm text-gray-600">
                  <button className="hover:bg-gray-100 px-2 py-1 rounded">File</button>
                  <button className="hover:bg-gray-100 px-2 py-1 rounded">Edit</button>
                  <button className="hover:bg-gray-100 px-2 py-1 rounded">View</button>
                  <button className="hover:bg-gray-100 px-2 py-1 rounded">Insert</button>
                </div>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              <button 
                onClick={() => setShowDebugPanel(!showDebugPanel)}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2 shadow-md hover:shadow-lg"
              >
                <BarChart3 className="w-4 h-4" />
                {showDebugPanel ? 'Hide' : 'Show'} Visualizations
              </button>
              
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-gray-500" />
                <span className="text-sm text-gray-600">{users.length} online</span>
              </div>

              {/* Active Users */}
              <div className="flex items-center -space-x-2">
                {users.map(user => (
                  <div
                    key={user.id}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-medium border-2 border-white relative"
                    style={{ backgroundColor: user.color }}
                    title={user.name}
                  >
                    {user.avatar}
                    {user.isTyping && (
                      <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-green-500 rounded-full border-2 border-white animate-pulse"></div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
          
          {/* Toolbar */}
          <div className="flex items-center gap-1 pt-2 border-t border-gray-200">
            <button className="p-2 hover:bg-gray-100 rounded"><Undo className="w-4 h-4" /></button>
            <button className="p-2 hover:bg-gray-100 rounded"><Redo className="w-4 h-4" /></button>
            <button className="p-2 hover:bg-gray-100 rounded"><Printer className="w-4 h-4" /></button>
            <div className="w-px h-6 bg-gray-300 mx-1"></div>
            <button className="p-2 hover:bg-gray-100 rounded"><Bold className="w-4 h-4" /></button>
            <button className="p-2 hover:bg-gray-100 rounded"><Italic className="w-4 h-4" /></button>
            <button className="p-2 hover:bg-gray-100 rounded"><Underline className="w-4 h-4" /></button>
          </div>
        </div>
      </div>

      <div className="flex">
        {/* Main Document */}
        <div className="flex-1 flex justify-center py-8 px-4">
          <div className="w-full max-w-4xl">
            {/* Conflict Banner */}
            {conflicts.length > 0 && (
              <div className="mb-4 bg-amber-50 border border-amber-300 rounded-lg p-4 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-semibold text-amber-900">Concurrent Edit Detected!</h3>
                  <p className="text-sm text-amber-800">
                    Multiple users edited simultaneously. Vector clocks detected {conflicts.length} conflict(s).
                  </p>
                </div>
              </div>
            )}

            {/* Document */}
            <div className="bg-white shadow-lg rounded-sm" style={{ minHeight: '11in' }}>
              <div className="p-16">
                <textarea
                  ref={editorRef}
                  value={documentText}
                  onChange={handleTextChange}
                  placeholder="Start typing..."
                  className="w-full min-h-screen border-none outline-none resize-none text-gray-900"
                  style={{
                    fontSize: '11pt',
                    lineHeight: '1.5',
                    fontFamily: 'Arial, sans-serif'
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Full Screen Visualization Modal */}
      {showDebugPanel && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full h-full bg-gradient-to-b from-gray-50 to-white rounded-lg shadow-2xl flex flex-col overflow-hidden">
            {/* Sticky Header */}
            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white p-4 shadow-lg flex-shrink-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <TrendingUp className="w-7 h-7" />
                  <div>
                    <h2 className="text-2xl font-bold">Clock Visualizations</h2>
                    <p className="text-sm text-blue-100">Real-time distributed system monitoring - Full Screen Mode</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowDebugPanel(false)}
                  className="text-white hover:bg-white/20 rounded-lg p-2 transition-colors bg-white/10"
                  title="Close visualization"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
            
            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Visualization Mode Toggle */}
              <div className="bg-white rounded-lg p-3 border-2 border-blue-200 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-gray-700">Visualization Mode:</span>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setVisualizationMode('both')}
                    className={`flex-1 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
                      visualizationMode === 'both'
                        ? 'bg-blue-600 text-white shadow-md'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    Both
                  </button>
                  <button
                    onClick={() => setVisualizationMode('lamport')}
                    className={`flex-1 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
                      visualizationMode === 'lamport'
                        ? 'bg-purple-600 text-white shadow-md'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    Lamport Only
                  </button>
                  <button
                    onClick={() => setVisualizationMode('vector')}
                    className={`flex-1 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
                      visualizationMode === 'vector'
                        ? 'bg-indigo-600 text-white shadow-md'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    Vector Only
                  </button>
                </div>
              </div>

              
              <div className="grid grid-cols-4 gap-4">
                {users.map(user => {
                  const lamport = Math.max(...user.vector, 0);
                  return (
                    <div 
                      key={user.id} 
                      className={`p-3 rounded-lg border-2 transition-all ${
                        user.id === currentUser?.id
                          ? 'border-blue-500 bg-gradient-to-br from-blue-50 to-indigo-50 shadow-md' 
                          : 'border-gray-200 bg-white hover:shadow-md'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <div
                            className="w-5 h-5 rounded-full flex items-center justify-center text-white text-xs font-medium shadow-sm"
                            style={{ backgroundColor: user.color }}
                          >
                            {user.avatar}
                          </div>
                          <span className="font-semibold text-sm">{user.name}</span>
                          {user.id === currentUser?.id && (
                            <span className="text-[10px] bg-blue-600 text-white px-1.5 py-0.5 rounded">You</span>
                          )}
                        </div>
                        {user.isTyping && (
                          <span className="text-[10px] text-green-600 font-medium animate-pulse">●</span>
                        )}
                      </div>
                      <div className="text-xs space-y-1.5">
                        <div className="flex justify-between items-center">
                          <span className="text-gray-600 font-semibold">Lamport:</span>
                          <span className="font-bold text-purple-600 font-mono text-base">{lamport}</span>
                        </div>
                        <div className="flex justify-between items-start">
                          <span className="text-gray-600 font-semibold">Vector:</span>
                          <span className="font-mono text-xs text-gray-600 text-right max-w-[140px] truncate">
                            [{user.vector.slice(0, users.length).join(',')}]
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Lamport Clock Visualizations - PRIORITIZED */}
              {(visualizationMode === 'both' || visualizationMode === 'lamport') && (
                <div className="space-y-6">
                  <div className="flex items-center gap-2 mb-2">
                    <TrendingUp className="w-5 h-5 text-purple-600" />
                    <h2 className="text-lg font-bold text-gray-800">Lamport Clock Visualizations</h2>
                  </div>
                  <LamportClockVisualization 
                    users={users}
                    operations={operations}
                  />
                </div>
              )}

              {/* Vector Clock Visualizations */}
              {(visualizationMode === 'both' || visualizationMode === 'vector') && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 mb-2">
                    <BarChart3 className="w-5 h-5 text-indigo-600" />
                    <h2 className="text-lg font-bold text-gray-800">Vector Clock Visualizations</h2>
                  </div>
                  <VectorClockVisualization 
                    users={users}
                    operations={operations}
                    conflicts={conflicts}
                  />
                </div>
              )}

              {/* Recent Operations Timeline */}
              <div className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-lg p-3 border border-gray-200">
                <h3 className="text-sm font-bold text-gray-700 mb-2 flex items-center gap-2">
                  <Clock className="w-4 h-4" />
                  Operation History
                </h3>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {operations.slice(-15).reverse().map((op) => {
                    const user = users.find(u => u.id === op.userId);
                    if (!user) return null;
                    
                    const isConflict = conflicts.some(
                      c => c.op1.id === op.id || c.op2.id === op.id
                    );
                    
                    return (
                      <div
                        key={op.id}
                        className={`p-2.5 rounded-lg text-xs border-l-4 transition-all hover:shadow-sm ${
                          isConflict ? 'border-red-400 bg-red-50' : ''
                        }`}
                        style={{ 
                          borderLeftColor: isConflict ? '#ef4444' : user.color,
                          backgroundColor: isConflict ? '#fef2f2' : `${user.color}15`
                        }}
                      >
                        <div className="flex justify-between items-start mb-1">
                          <div className="flex items-center gap-2">
                            <div
                              className="w-3 h-3 rounded-full"
                              style={{ backgroundColor: user.color }}
                            />
                            <span className="font-medium text-gray-700">{user.name}</span>
                            {isConflict && (
                              <span className="text-[10px] bg-red-500 text-white px-1.5 py-0.5 rounded font-bold">
                                CONFLICT
                              </span>
                            )}
                          </div>
                          <span className="text-gray-500 text-[10px]">{op.type}</span>
                        </div>
                        <div className="font-mono text-gray-600 text-[10px] mt-1">
                          Vector: [{op.vector.slice(0, users.length).join(',')}] | 
                          Lamport: <span className="font-bold text-purple-600">{Math.max(...op.vector)}</span>
                        </div>
                      </div>
                    );
                  })}
                  {operations.length === 0 && (
                    <div className="text-center text-gray-400 text-xs py-4">
                      No operations yet. Start typing to see vector clocks in action!
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
  );
};

export default DocumentEditor;