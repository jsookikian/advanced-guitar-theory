// Stand-in for the canvas host's "grok/canvas" module: it re-exports React's hooks and types.
export { useState, useMemo, useEffect, useLayoutEffect, useRef, useCallback, Fragment } from "react";
export type { CSSProperties, ChangeEvent, MouseEvent, PointerEvent, ReactNode } from "react";
