'use client';

import React from 'react';
import { User, Operation } from '@/lib/types';
import { TrendingUp, Clock } from 'lucide-react';

interface LamportClockVisualizationProps {
  users: User[];
  operations: Operation[];
}

const LamportClockVisualization: React.FC<LamportClockVisualizationProps> = ({ 
  users, 
  operations 
}) => {
  // Sort users by ID for consistent ordering
  const sortedUsers = [...users].sort((a, b) => a.id.localeCompare(b.id));
  
  // Get recent operations for timeline (last 20)
  const recentOps = operations.slice(-20).reverse();
  
  // Calculate max Lamport value for scaling
  const maxLamport = Math.max(
    ...users.map(u => Math.max(...(u.vector || []), 0)),
    ...operations.map(op => Math.max(...(op.vector || []), 0)),
    1
  );

  // Group operations by user for line chart
  const operationsByUser = sortedUsers.map(user => ({
    user,
    ops: operations.filter(op => op.userId === user.id).slice(-15)
  }));

  return (
    <div className="space-y-6">
      {/* Lamport Clock Timeline Chart */}
      <div className="bg-gradient-to-br from-purple-50 via-pink-50 to-red-50 rounded-lg p-5 border-2 border-purple-300 shadow-lg">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-600 rounded-lg">
              <Clock className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                Lamport Clock Timeline
                <TrendingUp className="w-4 h-4 text-purple-600" />
              </h3>
              <p className="text-xs text-gray-600">Logical time progression across all users</p>
            </div>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold text-purple-600">
              {maxLamport}
            </div>
            <div className="text-xs text-gray-500">Max Lamport</div>
          </div>
        </div>

        {/* Line Chart */}
        <div className="relative h-80 bg-white rounded-lg p-4 border border-purple-200">
          <svg width="100%" height="100%" className="overflow-visible">
            {/* Grid lines */}
            {[...Array(6)].map((_, i) => {
              const y = (i * 280) / 5;
              const value = maxLamport - (i * maxLamport) / 5;
              return (
                <g key={i}>
                  <line
                    x1="60"
                    y1={y + 20}
                    x2="100%"
                    y2={y + 20}
                    stroke="#e5e7eb"
                    strokeWidth="1"
                    strokeDasharray="3,3"
                  />
                  <text
                    x="55"
                    y={y + 24}
                    fontSize="10"
                    fill="#6b7280"
                    textAnchor="end"
                    className="font-mono font-bold"
                  >
                    {Math.round(value)}
                  </text>
                </g>
              );
            })}

            {/* Y-axis label */}
            <text
              x="30"
              y="160"
              fontSize="12"
              fill="#4b5563"
              fontWeight="bold"
              transform="rotate(-90, 30, 160)"
              textAnchor="middle"
            >
              Lamport Time
            </text>

            {/* User lines */}
            {operationsByUser.map(({ user, ops }) => {
              if (ops.length === 0) return null;
              
              const points = ops.map((op, opIndex) => {
                const lamport = Math.max(...(op.vector || []));
                const x = 70 + (opIndex * ((100 - 10) / Math.max(ops.length - 1, 1))); // Percentage-based
                const y = 20 + (280 * (1 - lamport / maxLamport));
                return `${x},${y}`;
              }).join(' ');

              return (
                <g key={user.id}>
                  {/* Line */}
                  <polyline
                    points={points}
                    fill="none"
                    stroke={user.color}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity="0.8"
                  />
                  {/* Points */}
                  {ops.map((op, opIndex) => {
                    const lamport = Math.max(...(op.vector || []));
                    const x = 70 + (opIndex * ((100 - 10) / Math.max(ops.length - 1, 1)));
                    const y = 20 + (280 * (1 - lamport / maxLamport));
                    
                    return (
                      <g key={op.id}>
                        <circle
                          cx={`${x}%`}
                          cy={y}
                          r="5"
                          fill={user.color}
                          stroke="white"
                          strokeWidth="2"
                          className="hover:r-7 transition-all cursor-pointer"
                        >
                          <title>
                            {user.name}: Lamport={lamport}, Op={op.type}
                          </title>
                        </circle>
                        {/* Lamport label */}
                        {opIndex % 3 === 0 && (
                          <text
                            x={`${x}%`}
                            y={y - 8}
                            fontSize="9"
                            fill={user.color}
                            textAnchor="middle"
                            className="font-mono font-bold"
                          >
                            {lamport}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </g>
              );
            })}

            {/* X-axis */}
            <line
              x1="60"
              y1="300"
              x2="100%"
              y2="300"
              stroke="#4b5563"
              strokeWidth="2"
            />
            <text
              x="50%"
              y="325"
              fontSize="12"
              fill="#4b5563"
              fontWeight="bold"
              textAnchor="middle"
            >
              Operations (Recent)
            </text>
          </svg>

          {/* Legend */}
          <div className="absolute bottom-4 left-4 flex flex-wrap gap-3 mt-2">
            {sortedUsers.map(user => (
              <div key={user.id} className="flex items-center gap-2 bg-white/80 px-2 py-1 rounded shadow-sm">
                <div
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: user.color }}
                />
                <span className="text-xs font-medium text-gray-700">{user.name}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Lamport Clock Comparison Bar Chart */}
      <div className="bg-gradient-to-br from-indigo-50 to-blue-50 rounded-lg p-5 border-2 border-indigo-300 shadow-lg">
        <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
          <Clock className="w-5 h-5 text-indigo-600" />
          Lamport Clock Comparison
        </h3>
        
        <div className="space-y-4">
          {sortedUsers.map((user) => {
            const lamport = Math.max(...(user.vector || []), 0);
            const percentage = (lamport / maxLamport) * 100;
            
            return (
              <div key={user.id} className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-5 h-5 rounded-full shadow-sm"
                      style={{ backgroundColor: user.color }}
                    />
                    <span className="font-semibold text-gray-700">{user.name}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-xs text-gray-500 font-mono">
                      Vector: [{user.vector.slice(0, sortedUsers.length).join(',')}]
                    </span>
                    <span className="text-lg font-bold text-indigo-600 font-mono">
                      L = {lamport}
                    </span>
                  </div>
                </div>
                <div className="relative h-8 bg-gray-200 rounded-full overflow-hidden shadow-inner">
                  <div
                    className="h-full rounded-full transition-all duration-500 flex items-center justify-end pr-3"
                    style={{
                      width: `${percentage}%`,
                      background: `linear-gradient(90deg, ${user.color}80, ${user.color})`
                    }}
                  >
                    {percentage > 15 && (
                      <span className="text-xs font-bold text-white drop-shadow">
                        {lamport}
                      </span>
                    )}
                  </div>
                  {percentage <= 15 && (
                    <span className="absolute inset-y-0 left-3 flex items-center text-xs font-bold text-gray-700">
                      {lamport}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Lamport Clock Statistics */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-lg p-4 border-2 border-green-300 shadow-md">
          <div className="text-3xl font-bold text-green-600 font-mono mb-1">
            {maxLamport}
          </div>
          <div className="text-xs text-gray-600 font-medium">Maximum Lamport</div>
          <div className="text-[10px] text-gray-500 mt-1">Across all users</div>
        </div>
        
        <div className="bg-gradient-to-br from-orange-50 to-amber-50 rounded-lg p-4 border-2 border-orange-300 shadow-md">
          <div className="text-3xl font-bold text-orange-600 font-mono mb-1">
            {operations.length}
          </div>
          <div className="text-xs text-gray-600 font-medium">Total Operations</div>
          <div className="text-[10px] text-gray-500 mt-1">Document history</div>
        </div>
        
        <div className="bg-gradient-to-br from-pink-50 to-rose-50 rounded-lg p-4 border-2 border-pink-300 shadow-md">
          <div className="text-3xl font-bold text-pink-600 font-mono mb-1">
            {sortedUsers.length}
          </div>
          <div className="text-xs text-gray-600 font-medium">Active Users</div>
          <div className="text-[10px] text-gray-500 mt-1">In session</div>
        </div>
      </div>

      {/* Lamport Clock Evolution Table */}
      <div className="bg-gradient-to-br from-cyan-50 to-blue-50 rounded-lg p-5 border-2 border-cyan-300 shadow-lg">
        <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-cyan-600" />
          Lamport Clock Evolution (Recent Operations)
        </h3>
        
        <div className="overflow-x-auto bg-white rounded-lg border border-cyan-200">
          <table className="w-full text-sm">
            <thead className="bg-cyan-100">
              <tr>
                <th className="text-left p-3 font-bold text-gray-700">Time</th>
                <th className="text-left p-3 font-bold text-gray-700">User</th>
                <th className="text-center p-3 font-bold text-gray-700">Operation</th>
                <th className="text-center p-3 font-bold text-gray-700">Lamport</th>
                <th className="text-center p-3 font-bold text-gray-700">Vector Clock</th>
                <th className="text-center p-3 font-bold text-gray-700">Progress</th>
              </tr>
            </thead>
            <tbody>
              {recentOps.slice(0, 10).map((op, index) => {
                const user = sortedUsers.find(u => u.id === op.userId);
                if (!user) return null;
                
                const lamport = Math.max(...(op.vector || []));
                const progress = (lamport / maxLamport) * 100;
                
                return (
                  <tr
                    key={op.id}
                    className="border-b border-gray-200 hover:bg-cyan-50 transition-colors"
                  >
                    <td className="p-3 text-gray-500 font-mono text-xs">
                      #{recentOps.length - index}
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        <div
                          className="w-4 h-4 rounded-full"
                          style={{ backgroundColor: user.color }}
                        />
                        <span className="font-medium text-gray-700">{user.name}</span>
                      </div>
                    </td>
                    <td className="p-3 text-center">
                      <span className={`px-2 py-1 rounded text-xs font-semibold ${
                        op.type === 'insert' 
                          ? 'bg-green-100 text-green-700' 
                          : 'bg-red-100 text-red-700'
                      }`}>
                        {op.type.toUpperCase()}
                      </span>
                    </td>
                    <td className="p-3 text-center">
                      <span className="text-xl font-bold text-cyan-600 font-mono">
                        {lamport}
                      </span>
                    </td>
                    <td className="p-3 text-center">
                      <span className="font-mono text-xs text-gray-600">
                        [{op.vector.slice(0, sortedUsers.length).join(',')}]
                      </span>
                    </td>
                    <td className="p-3">
                      <div className="relative h-4 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${progress}%`,
                            background: `linear-gradient(90deg, ${user.color}80, ${user.color})`
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default LamportClockVisualization;

