export const endpoint = "https://coolcode-reference-api.jeffdyer.workers.dev/figi";
export const timeoutMs = 18000;
export const presets = [
  {ticker:"RY",label:"Royal Bank",compare:["CN","US"]},
  {ticker:"IBM",label:"Receipt or share?",compare:["CN","US"]},
  {ticker:"BCE",label:"Different issuers",compare:["CN","LN"]},
  {ticker:"SHOP",label:"Toronto venue",compare:["CT","CN"]},
  {ticker:"GOOG",label:"Alphabet",compare:["US","CN"]}
];
export {sample} from "./example-2026-12-19.mjs";
