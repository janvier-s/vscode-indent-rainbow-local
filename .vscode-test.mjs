import * as os from 'os';
import * as path from 'path';
import { defineConfig } from '@vscode/test-cli';

// Keep user-data-dir short so macOS/Linux IPC sockets stay under the 103-byte sun_path limit.
const userDataDir = path.join(os.tmpdir(), 'vsc-ir-test-ud');

export default defineConfig({
  files: 'out/test/*.test.js',
  workspaceFolder: './tests',
  launchArgs: [
    '--disable-extensions',
    '--skip-welcome',
    '--skip-release-notes',
    '--disable-workspace-trust',
    '--user-data-dir',
    userDataDir,
  ],
  mocha: {
    ui: 'tdd',
    timeout: 20000,
  },
});
