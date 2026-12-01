
const { app, BrowserWindow } = require('electron');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

// O jogo pronto fica em www/ (gerado por "npm run build").
// Servir a raiz do repositório entregava o servidor de sinalização no lugar do jogo.
const root = path.resolve(__dirname, '..', 'www');

const mime = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'text/javascript',
    '.mjs': 'text/javascript',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp'
};

let server;

function startServer() {
    return new Promise((resolve, reject) => {
        server = http.createServer((req, res) => {
            let pathname;

            try {
                pathname = decodeURIComponent(
                    new URL(req.url, 'http://127.0.0.1').pathname
                );
            } catch {
                res.writeHead(400);
                return res.end('Bad request');
            }

            const relative = pathname === '/'
                ? 'index.html'
                : pathname.replace(/^\/+/, '');

            const file = path.resolve(root, relative);

            if (!file.startsWith(root + path.sep)) {
                res.writeHead(403);
                return res.end('Forbidden');
            }

            fs.readFile(file, (err, data) => {
                if (err) {
                    res.writeHead(404);
                    return res.end('Not found');
                }

                res.writeHead(200, {
                    'Content-Type': mime[path.extname(file)] ||
                        'application/octet-stream'
                });

                res.end(data);
            });
        });

        server.once('error', reject);
        server.listen(4173, '127.0.0.1', resolve);
    });
}

function createWindow() {
    const win = new BrowserWindow({
        width: 1280,
        height: 800,
        minWidth: 960,
        minHeight: 600,
        autoHideMenuBar: true,
        backgroundColor: '#101820',
        webPreferences: {
            contextIsolation: true,
            nodeIntegration: false
        }
    });

    win.loadURL('http://127.0.0.1:4173/');
}

app.whenReady().then(async () => {
    await startServer();
    createWindow();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
}).catch(err => {
    console.error(err);
    app.quit();
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
    server?.close();
});
