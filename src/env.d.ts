declare module "*.md" {
  const content: string;
  export default content;
}

declare module "*.ogg" {
  const url: string;
  export default url;
}

declare module "*.css";

declare const __GIT_HASH__: string | undefined;
declare const __IS_PROD__: boolean | undefined;
