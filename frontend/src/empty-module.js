// Empty module for web compatibility
// This file is used as an alias for 3D libraries that are not compatible with web

// Mock Canvas component
const Canvas = ({ children, ...props }) => null;

// Mock hooks
const useFrame = () => {};
const useThree = () => ({ gl: {}, scene: {}, camera: {} });
const extend = () => {};

// Mock drei components
const OrbitControls = () => null;
const Text = () => null;
const Box = () => null;
const Sphere = () => null;
const Plane = () => null;
const useTexture = () => null;
const Environment = () => null;

// Mock physics components
const Physics = ({ children, ...props }) => children || null;
const useBox = () => [null, { position: { set: () => {} } }];
const useSphere = () => [null, { position: { set: () => {} } }];
const useConstraint = () => {};
const usePlane = () => [null];

// Three.js mock
const Vector3 = class { constructor() {} };
const Color = class { constructor() {} };
const Mesh = class { constructor() {} };
const BoxGeometry = class { constructor() {} };
const SphereGeometry = class { constructor() {} };
const MeshBasicMaterial = class { constructor() {} };

// Default export for Three.js
const THREE = {
  Vector3,
  Color,
  Mesh,
  BoxGeometry,
  SphereGeometry,
  MeshBasicMaterial,
};

// Named exports for react-three-fiber
export { Canvas, useFrame, useThree, extend };

// Named exports for react-three-drei
export { OrbitControls, Text, Box, Sphere, Plane, useTexture, Environment };

// Named exports for react-three-cannon
export { Physics, useBox, useSphere, useConstraint, usePlane };

// Default and named exports for three
export default THREE;
export * from './empty-module.js';