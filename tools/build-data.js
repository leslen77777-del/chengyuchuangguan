/*
 * 从 data/*.json 生成运行时 data/*.js 模块。
 * 微信小程序不支持直接 require JSON 文件，因此题库必须先编译成 CommonJS 模块。
 *
 * 重要：游戏题库（成语/歇后语）只取源数据的前 N 条精简版，避免主包超过 1.5MB。
 *   - 全量 30895 条成语在 pkgDictA/B/C 分包，由词典页异步加载，供搜索与学习使用。
 *   - 游戏（接龙/填字/消消乐/歇后语/每日挑战）用精简题库即可，字段结构与源数据一致。
 *
 * 使用：node tools/build-data.js
 */
const fs = require('fs');
const path = require('path');

const dataDir = path.join(__dirname, '..', 'data');

// 游戏题库精简上限；设为 0 表示全量生成。
const LITE_LIMITS = {
  idioms: 1200,
  xiehouyu: 400
};

const names = ['idioms', 'xiehouyu', 'levels', 'achievements', 'picture-quiz'];

names.forEach(function (name) {
  const jsonPath = path.join(dataDir, name + '.json');
  const jsPath = path.join(dataDir, name + '.js');
  const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  const limit = LITE_LIMITS[name];
  const output = limit && data.length > limit ? data.slice(0, limit) : data;
  const content = 'module.exports = ' + JSON.stringify(output) + ';\n';
  fs.writeFileSync(jsPath, content, 'utf8');
  console.log(
    name + '.js  <-  ' + name + '.json  (' +
    output.length + ' / ' + data.length + ' 条, ' +
    Buffer.byteLength(content, 'utf8') + ' bytes)'
  );
});

console.log('题库模块生成完成。');
