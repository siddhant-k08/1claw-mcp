// Everything here goes to stderr: stdout belongs to the MCP protocol.
const useColor = process.stderr.isTTY && !process.env.NO_COLOR;
const paint = (code) => (text) => (useColor ? `\x1b[${code}m${text}\x1b[0m` : text);

export const color = { red: paint("1;31"), white: paint("1;97"), green: paint("32"), yellow: paint("33"), dim: paint("2") };

const ONE = [" _ ", "/ |", "| |", "| |", "|_|"];
const CLAW = [
  "  ____ _                 ",
  " / ___| | __ ___      __ ",
  "| |   | |/ _` \\ \\ /\\ / / ",
  "| |___| | (_| |\\ V  V /  ",
  " \\____|_|\\__,_| \\_/\\_/   ",
];

export const banner = () => ONE.map((line, i) => `${color.red(line)} ${color.white(CLAW[i])}`).join("\n");

export const log = (message) => process.stderr.write(`${message}\n`);
