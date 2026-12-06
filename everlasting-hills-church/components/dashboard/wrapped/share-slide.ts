/** Keep presentation content in a slide image, excluding story controls. */
export function keepInShare(node: Node): boolean {
  return node.nodeType !== Node.ELEMENT_NODE || !(node as Element).hasAttribute("data-noshare");
}
