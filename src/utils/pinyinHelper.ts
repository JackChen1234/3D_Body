const INITIALS = 'ABCDEFGHJKLMNOPQRSTWXYZ';
const BOUNDARIES = [
  '啊', '芭', '擦', '搭', '蛾', '发', '噶', '哈',
  '击', '喀', '垃', '妈', '拿', '哦', '啪', '期',
  '然', '撒', '塌', '挖', '昔', '压', '匝',
];

/**
 * 获取中文字符串的拼音首字母（基于 GB2312 localeCompare 边界表，零外部依赖）。
 * 非中文字符（英文字母/数字）原样保留小写。
 */
export function getPinyinInitials(text: string): string {
  let result = '';
  for (const ch of text) {
    if (/[a-zA-Z0-9]/.test(ch)) {
      result += ch.toLowerCase();
      continue;
    }
    if (/[\u4e00-\u9fa5]/.test(ch)) {
      let matched = '';
      for (let i = BOUNDARIES.length - 1; i >= 0; i--) {
        if (ch.localeCompare(BOUNDARIES[i], 'zh-CN') >= 0) {
          matched = INITIALS[i].toLowerCase();
          break;
        }
      }
      result += matched;
    }
  }
  return result;
}
