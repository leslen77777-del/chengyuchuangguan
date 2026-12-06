/**
 * 检查所有 require / require.async 调用的路径是否为静态字符串字面量。
 *
 * 微信小程序的模块加载器在编译期分析依赖，路径必须是静态字面量。
 * 动态拼接路径（如 require.async(path)、require('./' + name)）在 Node 测试里
 * 能正常运行，但在微信真机上会报 "module xxx is not defined" 或静默失败。
 * 本检查专门防止这类 bug 回归。
 *
 * 用法: node tools/test-require-paths.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SKIP_DIRS = new Set(['tools', 'docs', '.workbuddy', 'node_modules', 'miniprogram_npm']);

function collectJsFiles(dir, out) {
  fs.readdirSync(dir).forEach(function (name) {
    const full = path.join(dir, name);
    const rel = path.relative(ROOT, full).split(path.sep);
    if (SKIP_DIRS.has(rel[0])) return;
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      collectJsFiles(full, out);
    } else if (name.endsWith('.js')) {
      out.push(full);
    }
  });
  return out;
}

// 匹配 require(...) / require.async(...)，捕获参数内容。
const CALL_PATTERN = /\brequire(?:\.async)?\s*\(\s*([^)]*?)\s*\)/g;

function checkFile(file) {
  const raw = fs.readFileSync(file, 'utf-8');
  // 剥离注释，避免注释里的示例代码（如 require.async(variable)）被误判。
  // 按行处理以保留行号；块注释用状态标记。
  const lines = raw.split('\n');
  let inBlock = false;
  const cleanLines = lines.map(function (line) {
    let out = '';
    let i = 0;
    while (i < line.length) {
      if (inBlock) {
        const end = line.indexOf('*/', i);
        if (end < 0) break;
        inBlock = false;
        i = end + 2;
        continue;
      }
      if (line.slice(i, i + 2) === '/*') {
        inBlock = true;
        i += 2;
        continue;
      }
      if (line.slice(i, i + 2) === '//') break;
      out += line.charAt(i);
      i += 1;
    }
    return out;
  });
  const text = cleanLines.join('\n');
  const issues = [];
  let match;
  CALL_PATTERN.lastIndex = 0;
  while ((match = CALL_PATTERN.exec(text)) !== null) {
    const arg = match[1].trim();
    // 合法：单引号或双引号包裹的静态字符串字面量
    if (/^(['"])[^'"]+\1$/.test(arg)) continue;
    const line = text.slice(0, match.index).split('\n').length;
    issues.push({ line: line, arg: arg });
  }
  return issues;
}

function main() {
  const files = collectJsFiles(ROOT, []);
  const bad = [];
  files.forEach(function (file) {
    const issues = checkFile(file);
    if (issues.length) bad.push({ file: path.relative(ROOT, file), issues: issues });
  });

  if (bad.length) {
    console.error('发现动态 require 路径（微信真机会加载失败）:');
    bad.forEach(function (item) {
      item.issues.forEach(function (issue) {
        console.error('  ' + item.file + ':' + issue.line + '  require(' + issue.arg + ')');
      });
    });
    process.exit(1);
  }

  console.log('✓ 检查 ' + files.length + ' 个 JS 文件，require 路径均为静态字面量');
}

main();
