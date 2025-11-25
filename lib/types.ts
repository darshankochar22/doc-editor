export interface User {
    id: string;
    name: string;
    color: string;
    avatar: string;
    vector: number[];
    cursorPos: number;
    isTyping: boolean;
    socketId?: string;
  }
  
  export interface Operation {
    id: string;
    userId: string;
    type: 'insert' | 'delete';
    position: number;
    content: string;
    oldContent: string;
    vector: number[];
    timestamp: number;
    lamport: number;
  }
  
  export interface Conflict {
    id: string;
    op1: Operation;
    op2: Operation;
    timestamp: number;
  }
  
  export interface ServerToClientEvents {
    userJoined: (user: User) => void;
    userLeft: (userId: string) => void;
    documentUpdate: (operation: Operation) => void;
    userTyping: (userId: string, isTyping: boolean) => void;
    initialState: (data: {
      users: User[];
      documentText: string;
      operations: Operation[];
    }) => void;
    conflictDetected: (conflict: Conflict) => void;
    usersUpdated: (users: User[]) => void;
  }
  
  export interface ClientToServerEvents {
    joinDocument: (user: Omit<User, 'socketId'>) => void;
    sendOperation: (operation: Operation) => void;
    userTyping: (isTyping: boolean) => void;
    leaveDocument: () => void;
  }