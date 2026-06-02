/**
 * Sandboxed Code Execution Service
 * Runs user code in isolated child processes with time + memory limits
 */

const express = require('express');
const { execSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

const app = express();
app.use(express.json({ limit: '1mb' }));

const TIMEOUT_MS = parseInt(process.env.MAX_EXECUTION_TIME || '10') * 1000;
const MEMORY_LIMIT_MB = parseInt(process.env.MAX_MEMORY_MB || '128');
const SANDBOX_DIR = os.tmpdir();

// Language configurations
const LANG_CONFIG = {
  python: {
    ext: 'py',
    runCmd: (file) => ['python3', ['-c', `
import sys, resource
resource.setrlimit(resource.RLIMIT_AS, (${MEMORY_LIMIT_MB * 1024 * 1024}, -1))
exec(open('${file}').read())
`]],
    directRun: (file) => ['python3', [file]],
  },
  javascript: {
    ext: 'js',
    directRun: (file) => ['node', [`--max-old-space-size=${MEMORY_LIMIT_MB}`, file]],
  },
  java: {
    ext: 'java',
    compile: (file, dir) => ['javac', ['-d', dir, file]],
    run: (className, dir) => ['java', ['-Xmx' + MEMORY_LIMIT_MB + 'm', '-cp', dir, className]],
  },
};

/**
 * Execute code and capture output
 */
async function executeCode(code, language, input = '', timeoutMs = TIMEOUT_MS) {
  const runId = crypto.randomBytes(8).toString('hex');
  const workDir = path.join(SANDBOX_DIR, `run_${runId}`);

  try {
    fs.mkdirSync(workDir, { recursive: true });

    const config = LANG_CONFIG[language];
    if (!config) throw new Error(`Unsupported language: ${language}`);

    let sourceFile;
    let runArgs;

    if (language === 'java') {
      // Java needs class name = filename
      const classMatch = code.match(/public class (\w+)/);
      const className = classMatch ? classMatch[1] : 'Solution';
      sourceFile = path.join(workDir, `${className}.java`);
      fs.writeFileSync(sourceFile, code);

      // Compile
      const compileResult = await runProcess('javac', [sourceFile], '', 10000);
      if (compileResult.exitCode !== 0) {
        return {
          success: false,
          error: 'Compilation error',
          stderr: compileResult.stderr,
          compilationError: true,
        };
      }
      runArgs = ['java', [`-Xmx${MEMORY_LIMIT_MB}m`, '-cp', workDir, className]];
    } else {
      sourceFile = path.join(workDir, `solution.${config.ext}`);
      fs.writeFileSync(sourceFile, code);
      runArgs = config.directRun(sourceFile);
    }

    const result = await runProcess(runArgs[0], runArgs[1], input, timeoutMs);
    return result;

  } finally {
    // Cleanup
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  }
}

/**
 * Run a process with timeout
 */
function runProcess(command, args, stdin, timeoutMs) {
  return new Promise((resolve) => {
    const startTime = Date.now();

    const child = spawn(command, args, {
      timeout: timeoutMs,
      killSignal: 'SIGKILL',
    });

    let stdout = '';
    let stderr = '';

    if (stdin) child.stdin.write(stdin);
    child.stdin.end();

    child.stdout.on('data', (d) => {
      stdout += d.toString();
      if (stdout.length > 50000) child.kill('SIGKILL'); // Output limit
    });

    child.stderr.on('data', (d) => {
      stderr += d.toString().substring(0, 2000);
    });

    child.on('close', (code, signal) => {
      const executionTimeMs = Date.now() - startTime;
      resolve({
        success: code === 0,
        exitCode: code,
        stdout: stdout.trim(),
        stderr: stderr.trim(),
        executionTimeMs,
        timedOut: signal === 'SIGKILL' && executionTimeMs >= timeoutMs - 100,
      });
    });

    child.on('error', (err) => {
      resolve({
        success: false,
        exitCode: -1,
        stdout: '',
        stderr: err.message,
        executionTimeMs: Date.now() - startTime,
        timedOut: false,
      });
    });
  });
}

// ── POST /execute ──────────────────────────────────────────────
app.post('/execute', async (req, res) => {
  const { code, language, testCases = [], timeoutMs = TIMEOUT_MS } = req.body;

  if (!code || !language) {
    return res.status(400).json({ error: 'code and language are required' });
  }

  // Security: Block dangerous imports
  const dangerousPatterns = [
    /import\s+os/i, /import\s+subprocess/i, /require\s*\(\s*['"]child_process/i,
    /require\s*\(\s*['"]fs/i, /__import__\s*\(\s*['"]os/i,
  ];

  for (const pattern of dangerousPatterns) {
    if (pattern.test(code)) {
      return res.status(400).json({
        error: 'Security violation: dangerous imports not allowed',
        securityViolation: true,
      });
    }
  }

  try {
    const results = [];
    let passedCount = 0;

    if (testCases.length === 0) {
      // Just run and return output
      const result = await executeCode(code, language, '', Math.min(timeoutMs, TIMEOUT_MS));
      return res.json({
        success: result.success,
        stdout: result.stdout,
        stderr: result.stderr,
        executionTimeMs: result.executionTimeMs,
        timedOut: result.timedOut,
      });
    }

    // Run against each test case
    for (const tc of testCases) {
      const result = await executeCode(
        code, language,
        tc.input || '',
        Math.min(timeoutMs, TIMEOUT_MS)
      );

      const actualOutput = result.stdout.trim();
      const expectedOutput = tc.expected_output?.trim() || '';
      const passed = result.success && actualOutput === expectedOutput;

      if (passed) passedCount++;

      results.push({
        input: tc.input,
        expectedOutput,
        actualOutput,
        passed,
        executionTimeMs: result.executionTimeMs,
        timedOut: result.timedOut,
        error: result.timedOut ? 'Time Limit Exceeded' : (result.stderr || null),
      });
    }

    res.json({
      testResults: results,
      passedCount,
      totalCount: testCases.length,
      allPassed: passedCount === testCases.length,
    });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'codepath-code-runner' });
});

const PORT = process.env.PORT || 8001;
app.listen(PORT, () => {
  console.log(`🏃 Code Runner listening on port ${PORT}`);
});
