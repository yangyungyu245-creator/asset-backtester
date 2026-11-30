// 검증 스크립트 공용: lib/*.ts 안의 확장자 없는 상대 import("./loan")를 node가 풀 수 있게 한다.
// node 24는 .ts를 타입만 지우고 바로 실행한다(별도 패키지 불필요).
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (e) {
      if (specifier.startsWith(".") && !/\.[a-z]+$/.test(specifier)) return nextResolve(`${specifier}.ts`, context);
      throw e;
    }
  },
});
