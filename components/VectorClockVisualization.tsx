'use client';

import React from 'react';
import { User, Operation } from '@/lib/types';

interface VectorClockVisualizationProps {
  users: User[];
  operations: Operation[];
  conflicts: Array<{ op1: Operation; op2: Operation }>;
}

const VectorClockVisualization: React.FC<VectorClockVisualizationProps> = ({ 
  users, 
  operations, 
  conflicts 
}) => {
  // Sort users by ID for consistent ordering
  const sortedUsers = [...users].sort((a, b) => a.id.localeCompare(b.id));
  
  // Get recent operations for timeline (last 15)
  const recentOps = operations.slice(-15).reverse();
  
  // Calculate max vector values for scaling
  const maxVectorValue = Math.max(
    ...users.map(u => Math.max(...(u.vector || []))),
    ...operations.map(op => Math.max(...(op.vector || []))),
    1
  );

  return (
    <div className="space-y-6">
      {/* Vector Clock Bars */}
      <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-lg p-4 border border-blue-200">
        <h3 className="text-sm font-bold text-gray-700 mb-3 flex items-center gap-2">
          <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
          Live Vector Clocks
        </h3>
        <div className="space-y-3">
          {sortedUsers.map((user, userIndex) => {
            const vector = user.vector || [];
            
            return (
              <div key={user.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-4 h-4 rounded-full"
                      style={{ backgroundColor: user.color }}
                    />
                    <span className="font-medium text-gray-700">{user.name}</span>
                  </div>
                  <span className="text-gray-500 font-mono">
                    L={Math.max(...vector)}
                  </span>
                </div>
                <div className="flex gap-1 items-end h-8">
                  {vector.map((value, index) => {
                    const height = (value / maxVectorValue) * 100;
                    const isOwnSlot = index === userIndex;
                    
                    return (
                      <div
                        key={index}
                        className={`flex-1 rounded-t transition-all duration-300 ${
                          isOwnSlot 
                            ? 'bg-gradient-to-t from-blue-500 to-blue-400 ring-2 ring-blue-300' 
                            : value > 0
                            ? 'bg-gradient-to-t from-gray-400 to-gray-300'
                            : 'bg-gray-200'
                        }`}
                        style={{ height: `${Math.max(height, 5)}%` }}
                        title={`User ${index}: ${value}`}
                      >
                        <div className="text-[8px] text-white font-bold text-center pt-0.5 opacity-90">
                          {value > 0 ? value : ''}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="flex gap-1 text-[8px] text-gray-400 font-mono">
                  {vector.map((_, index) => (
                    <div key={index} className="flex-1 text-center">
                      {index}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Timeline Graph */}
      <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-lg p-4 border border-purple-200">
        <h3 className="text-sm font-bold text-gray-700 mb-3 flex items-center gap-2">
          <span className="w-2 h-2 bg-purple-500 rounded-full"></span>
          Operation Timeline
        </h3>
        <div className="relative h-64 overflow-x-auto">
          <svg width="100%" height="100%" className="min-w-full">
            {/* Y-axis: Users */}
            {sortedUsers.map((user, index) => {
              const y = (index + 1) * (240 / (sortedUsers.length + 1));
              return (
                <g key={user.id}>
                  <line
                    x1="40"
                    y1={y}
                    x2="100%"
                    y2={y}
                    stroke="#e5e7eb"
                    strokeWidth="1"
                    strokeDasharray="4,4"
                  />
                  <text
                    x="35"
                    y={y + 4}
                    fontSize="10"
                    fill="#6b7280"
                    textAnchor="end"
                    className="font-medium"
                  >
                    {user.name.substring(0, 8)}
                  </text>
                  <circle
                    cx="42"
                    cy={y}
                    r="4"
                    fill={user.color}
                  />
                </g>
              );
            })}

            {/* Operations */}
            {recentOps.map((op, opIndex) => {
              const userIndex = sortedUsers.findIndex(u => u.id === op.userId);
              if (userIndex === -1) return null;
              
              const y = (userIndex + 1) * (240 / (sortedUsers.length + 1));
              const x = 50 + (opIndex * 45);
              const lamport = Math.max(...(op.vector || []));
              const isConflict = conflicts.some(
                c => c.op1.id === op.id || c.op2.id === op.id
              );
              
              return (
                <g key={op.id}>
                  <circle
                    cx={x}
                    cy={y}
                    r={isConflict ? "8" : "6"}
                    fill={sortedUsers[userIndex].color}
                    stroke={isConflict ? "#ef4444" : "#fff"}
                    strokeWidth={isConflict ? "2" : "1"}
                    className="transition-all"
                  >
                    {isConflict && (
                      <animate
                        attributeName="r"
                        values="6;8;6"
                        dur="2s"
                        repeatCount="indefinite"
                      />
                    )}
                  </circle>
                  <text
                    x={x}
                    y={y + 18}
                    fontSize="9"
                    fill="#6b7280"
                    textAnchor="middle"
                    className="font-mono"
                  >
                    {lamport}
                  </text>
                  {isConflict && (
                    <text
                      x={x}
                      y={y - 12}
                      fontSize="8"
                      fill="#ef4444"
                      textAnchor="middle"
                      className="font-bold"
                    >
                      ⚠
                    </text>
                  )}
                </g>
              );
            })}

            {/* Happens-before arrows */}
            {recentOps.slice(0, -1).map((op1, i) => {
              const op2 = recentOps[i + 1];
              const userIndex1 = sortedUsers.findIndex(u => u.id === op1.userId);
              const userIndex2 = sortedUsers.findIndex(u => u.id === op2.userId);
              
              if (userIndex1 === -1 || userIndex2 === -1) return null;
              
              const y1 = (userIndex1 + 1) * (240 / (sortedUsers.length + 1));
              const y2 = (userIndex2 + 1) * (240 / (sortedUsers.length + 1));
              const x1 = 50 + (i * 45) + 6;
              const x2 = 50 + ((i + 1) * 45) - 6;
              
              // Only show arrow if operations are related (same user or causal)
              const sameUser = op1.userId === op2.userId;
              if (!sameUser) return null;
              
              return (
                <g key={`arrow-${op1.id}-${op2.id}`}>
                  <defs>
                    <marker
                      id={`arrowhead-${i}`}
                      markerWidth="6"
                      markerHeight="6"
                      refX="5"
                      refY="3"
                      orient="auto"
                    >
                      <polygon
                        points="0 0, 6 3, 0 6"
                        fill="#9ca3af"
                        opacity="0.5"
                      />
                    </marker>
                  </defs>
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="#9ca3af"
                    strokeWidth="1.5"
                    strokeDasharray="3,3"
                    opacity="0.5"
                    markerEnd={`url(#arrowhead-${i})`}
                  />
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Vector Clock Matrix */}
      <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-lg p-4 border border-green-200">
        <h3 className="text-sm font-bold text-gray-700 mb-3 flex items-center gap-2">
          <span className="w-2 h-2 bg-green-500 rounded-full"></span>
          Vector Clock Matrix
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b-2 border-gray-300">
                <th className="text-left p-2 font-bold text-gray-700">User</th>
                {sortedUsers.map((_, index) => (
                  <th
                    key={index}
                    className="text-center p-2 font-mono font-bold text-gray-600 min-w-[40px]"
                  >
                    {index}
                  </th>
                ))}
                <th className="text-center p-2 font-bold text-gray-700">Lamport</th>
              </tr>
            </thead>
            <tbody>
              {sortedUsers.map((user, userIndex) => {
                const vector = user.vector || [];
                const lamport = Math.max(...vector, 0);
                
                return (
                  <tr
                    key={user.id}
                    className="border-b border-gray-200 hover:bg-white/50 transition-colors"
                  >
                    <td className="p-2">
                      <div className="flex items-center gap-2">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: user.color }}
                        />
                        <span className="font-medium text-gray-700">{user.name}</span>
                      </div>
                    </td>
                    {sortedUsers.map((_, index) => {
                      const value = vector[index] || 0;
                      const isOwnSlot = index === userIndex;
                      
                      return (
                        <td
                          key={index}
                          className={`text-center p-2 font-mono ${
                            isOwnSlot
                              ? 'bg-blue-100 font-bold text-blue-700'
                              : value > 0
                              ? 'bg-gray-100 text-gray-700'
                              : 'text-gray-400'
                          }`}
                        >
                          {value}
                        </td>
                      );
                    })}
                    <td className="text-center p-2 font-mono font-bold text-purple-600 bg-purple-50">
                      {lamport}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Conflict Visualization */}
      {conflicts.length > 0 && (
        <div className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-lg p-4 border-2 border-amber-300">
          <h3 className="text-sm font-bold text-amber-900 mb-3 flex items-center gap-2">
            <span className="w-2 h-2 bg-amber-500 rounded-full animate-pulse"></span>
            Concurrent Operations (Conflicts)
          </h3>
          <div className="space-y-3">
            {conflicts.map((conflict, index) => {
              const user1 = sortedUsers.find(u => u.id === conflict.op1.userId);
              const user2 = sortedUsers.find(u => u.id === conflict.op2.userId);
              
              return (
                <div
                  key={index}
                  className="bg-white rounded-lg p-3 border border-amber-200"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2 flex-1">
                      <div
                        className="w-4 h-4 rounded-full"
                        style={{ backgroundColor: user1?.color }}
                      />
                      <span className="text-xs font-medium text-gray-700">
                        {user1?.name}
                      </span>
                      <span className="text-xs font-mono text-gray-500">
                        [{conflict.op1.vector.join(',')}]
                      </span>
                    </div>
                    <div className="text-amber-600 font-bold">↔</div>
                    <div className="flex items-center gap-2 flex-1 justify-end">
                      <span className="text-xs font-mono text-gray-500">
                        [{conflict.op2.vector.join(',')}]
                      </span>
                      <span className="text-xs font-medium text-gray-700">
                        {user2?.name}
                      </span>
                      <div
                        className="w-4 h-4 rounded-full"
                        style={{ backgroundColor: user2?.color }}
                      />
                    </div>
                  </div>
                  <div className="text-xs text-gray-500 mt-2 text-center">
                    Concurrent: Both operations have incomparable vector clocks
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default VectorClockVisualization;

