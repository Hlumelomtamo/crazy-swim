import { app, BrowserWindow } from 'electron';
import { exec } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

let mainWindow;
let serverProcess;

// Start your Express server
function startServer() {
  return new Promise((resolve, reject) => {
    // Spawn your Node server as a child process
    serverProcess = exec('node server.js', (err, stdout, stderr) => {
      if (err) console.error('Server error:', err);
      if (stderr) console.error(stderr);
    });

    // Wait a bit for the server to start
    setTimeout(() => resolve(), 1500);
  });
}

// Create the Electron window
async function createWindow() {
  await startServer();

  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  // Load your app (served by Express)
  mainWindow.loadURL('http://localhost:3000');

  mainWindow.on('closed', () => {
    mainWindow = null;
    if (serverProcess) serverProcess.kill();
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    if (serverProcess) serverProcess.kill();
    app.quit();
  }
});
