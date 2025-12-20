import {
  ApiAttributes,
  Attributes,
  Components,
  ReservedAttributes,
} from '../config';
import { defineCustomElement } from '../utils';
import { Component } from './component';
import { ContextComponent } from './context';

type KeyMap = { element: HTMLElement; item: unknown };

class ForComponent extends Component {
  private keyMap = new Map<string, KeyMap>();

  protected render(value: string | null): void {
    const foreachArray = this.evaluateExpression(value);

    if (!Array.isArray(foreachArray)) {
      console.error('ForComponent: foreachArray is not an array');
      return;
    }

    const keyAttribute = this.getAttribute(ReservedAttributes.KEY);
    const asAttribute =
      this.getAttribute(ReservedAttributes.AS) ?? ApiAttributes.ITEM;

    this._addNewChildrenInArray(foreachArray, asAttribute, keyAttribute);
    this._removeChildrenNotInArray(foreachArray, keyAttribute);
    this._updateChildrenInArray(foreachArray, asAttribute, keyAttribute);
    this._removeNotContextChildren();
  }

  private getItemKey(
    item: unknown,
    index: number,
    keyAttribute: string | null
  ): string {
    if (keyAttribute && typeof item === 'object' && item !== null) {
      const key = (item as Record<string, unknown>)[keyAttribute];
      // Ensure key is a valid string or number
      if (key !== null && key !== undefined) {
        return String(key);
      }
    }
    return String(index);
  }

  private _removeChildrenNotInArray(
    foreachArray: unknown[],
    keyAttribute: string | null
  ): void {
    const keysArray = foreachArray.map((item, index) =>
      this.getItemKey(item, index, keyAttribute)
    );
    const keysToRemove = Array.from(this.keyMap.keys()).filter(
      key => !keysArray.includes(key)
    );

    keysToRemove.forEach(key => {
      const { element } = this.keyMap.get(key) as KeyMap;
      if (element) {
        element.remove();
      }
      this.keyMap.delete(key);
    });
  }

  private _addNewChildrenInArray(
    foreachArray: unknown[],
    asAttribute: string,
    keyAttribute: string | null
  ): void {
    foreachArray.forEach((item, index) => {
      const key = this.getItemKey(item, index, keyAttribute);

      if (this.keyMap.has(key)) {
        return;
      }

      const element = this._upsertItemElement(
        item,
        index,
        key,
        asAttribute,
        foreachArray
      );

      this.keyMap.set(key, { element, item });
      this.appendChild(element);
    });
  }

  private _updateChildrenInArray(
    foreachArray: unknown[],
    asAttribute: string,
    keyAttribute: string | null
  ): void {
    foreachArray.forEach((currentItem, index) => {
      const key = this.getItemKey(currentItem, index, keyAttribute);

      if (!this.keyMap.has(key)) {
        return;
      }

      const { element, item } = this.keyMap.get(key) as KeyMap;

      if (this.stableHash(item) === this.stableHash(currentItem)) {
        return;
      }

      const contextValue = this._createContextValue(
        currentItem,
        index,
        key,
        asAttribute,
        foreachArray
      );

      const contextElement = this._createContextElement(key, contextValue);
      this.keyMap.set(key, { element: contextElement, item: currentItem });
      element.replaceWith(contextElement);
    });
  }

  private stableHash(item: unknown): string {
    return JSON.stringify(item);
  }

  private _updateContextElement(
    element: HTMLElement,
    contextValue: Record<string, unknown>
  ): void {
    if (!(element instanceof ContextComponent)) {
      return;
    }

    element.setContext(contextValue);
  }

  private _upsertItemElement(
    item: unknown,
    index: number,
    key: string,
    asAttribute: string,
    foreachArray: unknown[]
  ): ContextComponent {
    const rehydratedElement = this.querySelector(
      `${Components.CONTEXT}[${Attributes.DATA_KEY}="${key}"]`
    ) as HTMLElement;

    const contextValue = this._createContextValue(
      item,
      index,
      key,
      asAttribute,
      foreachArray
    );

    if (rehydratedElement instanceof ContextComponent) {
      this._updateContextElement(rehydratedElement, contextValue);
      return rehydratedElement;
    }

    return this._createContextElement(key, contextValue);
  }

  private _createContextValue(
    item: unknown,
    index: number,
    key: string,
    asAttribute: string,
    foreachArray: unknown[]
  ): Record<string, unknown> {
    return {
      [asAttribute]: item,
      [ApiAttributes.KEY]: key,
      [ApiAttributes.ITEM]: item,
      [ApiAttributes.INDEX]: index,
      [ApiAttributes.LENGTH]: foreachArray.length,
      [ApiAttributes.ARRAY]: foreachArray,
    };
  }

  private _createContextElement(
    key: string,
    contextValue: Record<string, unknown>
  ): ContextComponent {
    const contextElement = document.createElement(
      Components.CONTEXT
    ) as ContextComponent;

    contextElement.setContext(contextValue);
    contextElement.append(...this.copyDefaultContent());
    contextElement.setAttribute(Attributes.DATA_KEY, key);

    return contextElement;
  }

  private _removeNotContextChildren(): void {
    if (this.firstChild && !(this.firstChild instanceof ContextComponent)) {
      this.firstChild.remove();
    }

    this.childNodes.forEach(child => {
      if (!(child instanceof ContextComponent)) {
        child.remove();
      }
    });
  }
}

defineCustomElement(Components.FOR, ForComponent);
