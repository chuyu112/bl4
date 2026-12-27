export const actions = [
  ["KeyW", "向上移动"],
  ["KeyS", "向下移动"],
  ["KeyA", "向左移动"],
  ["KeyD", "向右移动"],
  ["KeyJ", "普通攻击"],
  ["KeyQ", "职业技能一"],
  ["KeyE", "职业技能二"],
  ["KeyR", "职业技能三"],
  ["KeyF", "终极技能"],
  ["Space", "闪避"],
  ["Digit1", "生命药剂"],
  ["KeyG", "互动"],
];
export const skillCodes = actions.slice(4, 11).map((v) => v[0]);
const arrows = {
  ArrowLeft: "←",
  ArrowRight: "→",
  ArrowUp: "↑",
  ArrowDown: "↓",
  Space: "空格",
};
const valid = (code) =>
  typeof code === "string" &&
  !["KeyB", "KeyK", "KeyM", "KeyI"].includes(code) &&
  (/^(Key[A-Z]|Digit[0-9])$/.test(code) || Object.hasOwn(arrows, code));
export const label = (code) => arrows[code] || code.replace(/^(Key|Digit)/, "");
export const keyName = (config, command) =>
  label(config.layout?.[command] || command);
export function remap(config, command, key) {
  if (!valid(key) || !actions.some(([c]) => c === command)) return false;
  let current = (config.layout ??= {});
  const other = actions.find(([c]) => (current[c] || c) === key);
  if (other) current[other[0]] = current[command] || command;
  current[command] = key;
  return true;
}
export function resolve(config, code) {
  const map = config.layout;
  if (!map) return code;
  const match = actions.find(([c]) => (map[c] || c) === code);
  if (match) return match[0];
  return actions.some(([c]) => c === code) ? null : code;
}
export function movement(config) {
  return ["KeyW", "KeyA", "KeyS", "KeyD"]
    .map((k) => keyName(config, k))
    .join("");
}
