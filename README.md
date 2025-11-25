# Distributed Document Editor

A real-time collaborative document editor built with Next.js and Socket.IO, featuring vector clocks for conflict detection in distributed systems.

## Architecture

This project consists of two separate servers:

1. **Next.js Frontend Server** (Port 3000) - The React application
2. **Socket.IO Server** (Port 3001) - Real-time WebSocket server for collaboration

## Getting Started

### Option 1: Run Both Servers Together (Recommended for Development)

```bash
npm run dev:all
```

This starts both servers concurrently in a single terminal.

### Option 2: Run Servers Separately

You can run each server in its own terminal window:

**Terminal 1 - Next.js Frontend:**
```bash
npm run dev:next
# or
npm run dev
```

**Terminal 2 - Socket.IO Server:**
```bash
npm run dev:socket
# or
npm run server
# or
npm run socket
```

### Server Ports

- **Frontend**: http://localhost:3000
- **Socket.IO**: http://localhost:3001

### If Port 3001 is Already in Use

If you get an error that port 3001 is already in use, you can:

1. Find the process using the port:
   ```bash
   lsof -ti:3001
   ```

2. Kill the process:
   ```bash
   kill -9 $(lsof -ti:3001)
   ```

Or use a different port by setting the environment variable:
```bash
SOCKET_PORT=3002 npm run dev:socket
```

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
