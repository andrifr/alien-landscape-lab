/// <reference types="vite/client" />

// Allow importing WGSL shader source as a raw string: `import src from './x.wgsl?raw'`
declare module '*.wgsl?raw' {
  const src: string;
  export default src;
}
