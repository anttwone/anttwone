// Empty module for web compatibility
// This file is used as an alias for 3D libraries that are not compatible with web
export default {};
export const Canvas = () => null;
export const useFrame = () => {};
export const useThree = () => ({});
export const extend = () => {};
export const OrbitControls = () => null;
export const Text = () => null;
export const Box = () => null;
export const Sphere = () => null;
export const Plane = () => null;
export const useTexture = () => null;
export const Environment = () => null;
export const Physics = ({ children }) => children;
export const useBox = () => [null, {}];
export const useSphere = () => [null, {}];
export const useConstraint = () => {};
export const usePlane = () => [null];