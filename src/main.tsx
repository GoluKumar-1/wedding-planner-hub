import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

// Patch to prevent browser extensions from breaking React's DOM reconciliation
// This fixes "Failed to execute 'removeChild' on 'Node'" errors
const patchDOMRemoveChild = () => {
  const originalRemoveChild = Node.prototype.removeChild;
  Node.prototype.removeChild = function<T extends Node>(child: T): T {
    if (child.parentNode !== this) {
      console.warn('RemoveChild: node is not a child of this node');
      return child;
    }
    return originalRemoveChild.call(this, child) as T;
  };

  const originalInsertBefore = Node.prototype.insertBefore;
  Node.prototype.insertBefore = function<T extends Node>(newNode: T, referenceNode: Node | null): T {
    if (referenceNode && referenceNode.parentNode !== this) {
      console.warn('InsertBefore: reference node is not a child of this node');
      return newNode;
    }
    return originalInsertBefore.call(this, newNode, referenceNode) as T;
  };
};

patchDOMRemoveChild();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
