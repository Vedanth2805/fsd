const fs = require('fs');
const os = require('os');
const path = require('path');

/**
 * Checks whether a Linux host lacks CPU AVX support (requires MongoDB 4.4.x).
 */
function isLinuxWithoutAvx() {
  if (process.platform !== 'linux') return false;
  try {
    const cpuInfo = fs.readFileSync('/proc/cpuinfo', 'utf8');
    return !/\bavx\b/i.test(cpuInfo);
  } catch (_err) {
    return false;
  }
}

/**
 * Starts a cross-platform local MongoMemoryServer instance.
 * Automatically selects MongoDB 4.4.18 on non-AVX Linux CPUs.
 */
async function createLocalMongoServer() {
  const { MongoMemoryServer } = require('mongodb-memory-server');

  const binary = {};
  if (process.env.MONGO_MEMORY_VERSION) {
    binary.version = process.env.MONGO_MEMORY_VERSION;
  } else if (isLinuxWithoutAvx()) {
    binary.version = '4.4.18';
  }

  if (process.platform === 'linux') {
    const opensslDir = path.join(
      os.homedir(),
      '.cache',
      'mongodb-binaries',
      'openssl11',
      'usr',
      'lib',
      'x86_64-linux-gnu'
    );

    if (fs.existsSync(path.join(opensslDir, 'libcrypto.so.1.1'))) {
      const currentLd = process.env.LD_LIBRARY_PATH || '';
      if (!currentLd.includes(opensslDir)) {
        process.env.LD_LIBRARY_PATH = currentLd ? `${opensslDir}:${currentLd}` : opensslDir;
      }
    }
  }

  return MongoMemoryServer.create(
    Object.keys(binary).length > 0 ? { binary } : undefined
  );
}

module.exports = { createLocalMongoServer };
