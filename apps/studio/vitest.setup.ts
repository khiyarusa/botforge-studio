import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

const canvasContextStub = {
  font: "",
  measureText: (text: string) => ({
    width: Math.max(1, text.length * 7),
    fontBoundingBoxAscent: 10,
    fontBoundingBoxDescent: 3,
    actualBoundingBoxAscent: 10,
    actualBoundingBoxDescent: 3,
  }),
} as unknown as CanvasRenderingContext2D;

if (typeof HTMLCanvasElement !== "undefined") {
  HTMLCanvasElement.prototype.getContext = (() =>
    canvasContextStub) as unknown as typeof HTMLCanvasElement.prototype.getContext;
}

interface TestMatrix {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
  inverse: () => TestMatrix;
  translate: (x: number, y: number) => TestMatrix;
  scale: (scale: number) => TestMatrix;
}

function createTestMatrix(a = 1, b = 0, c = 0, d = 1, e = 0, f = 0): TestMatrix {
  return {
    a,
    b,
    c,
    d,
    e,
    f,
    inverse: () => createTestMatrix(1 / a, 0, 0, 1 / d, -e / a, -f / d),
    translate: (x: number, y: number) => createTestMatrix(a, b, c, d, e + x * a, f + y * d),
    scale: (scale: number) => createTestMatrix(a * scale, b, c, d * scale, e, f),
  };
}

if (typeof SVGElement !== "undefined") {
  const svgPrototype = SVGElement.prototype as unknown as {
    getCTM?: () => TestMatrix;
    getScreenCTM?: () => TestMatrix;
    getBBox?: () => { x: number; y: number; width: number; height: number };
  };
  svgPrototype.getCTM = () => createTestMatrix();
  svgPrototype.getScreenCTM = () => createTestMatrix();
  svgPrototype.getBBox = () => ({ x: 0, y: 0, width: 120, height: 40 });
}

if (typeof SVGSVGElement !== "undefined") {
  const svgRootPrototype = SVGSVGElement.prototype as unknown as {
    createSVGPoint?: () => {
      x: number;
      y: number;
      matrixTransform: (matrix: TestMatrix) => { x: number; y: number };
    };
  };
  svgRootPrototype.createSVGPoint = () => ({
    x: 0,
    y: 0,
    matrixTransform(matrix: TestMatrix) {
      return {
        x: this.x * matrix.a + this.y * matrix.c + matrix.e,
        y: this.x * matrix.b + this.y * matrix.d + matrix.f,
      };
    },
  });
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();

  const root = document.documentElement;
  root.removeAttribute("lang");
  root.removeAttribute("dir");
  root.removeAttribute("data-theme");
  root.removeAttribute("data-text-size");
  root.removeAttribute("data-contrast");
  root.removeAttribute("data-reduced-motion");
  root.removeAttribute("data-font");
});
