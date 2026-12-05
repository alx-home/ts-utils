/*
MIT License

Copyright (c) 2025 Alexandre GARCIN

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/

import { PropsWithChildren, Children, useState, useRef, isValidElement, useMemo } from 'react';
import type { DragEvent as ReactDragEvent, HTMLAttributes, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, RefObject } from 'react';
import { listenPointerGesture } from '@Events';
import { useEvent } from 'react-use-event-hook';

import { AnimatedOrder } from './AnimatedOrder';

class Box {
   constructor(public min: number, public max: number) {
   }

   public Collapse(pos: number) {
      return pos <= this.max && pos > this.min;
   }
}

const DraggableItem = ({ itemKey, elements, ...props }: HTMLAttributes<HTMLDivElement> & {
   itemKey: string | null,
   elements: RefObject<Map<string | null, HTMLDivElement>>
}) => {
   const onRef = useEvent((element: HTMLDivElement | null) => {
      if (element) {
         elements.current.set(itemKey, element);
      } else {
         elements.current.delete(itemKey);
      }
   });

   return <div {...props} ref={onRef} />;
};

export const Draggable = ({ children, vertical, onOrdersChange, className, active }: PropsWithChildren<{
   vertical: boolean,
   className?: string,
   onOrdersChange?: (_orders: number[]) => void,
   active?: boolean
}>) => {
   const elements = useRef(new Map<string | null, HTMLDivElement>());
   const ref = useRef<HTMLDivElement | null>(null);
   const [boundings, setBoundings] = useState<Box[]>();
   const dragRef = useRef<HTMLDivElement | null>(null);
   const touchPress = useRef<{ x: number, y: number, id: number, element: HTMLDivElement } | undefined>(undefined);
   const holdTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
   const suppressClick = useRef(false);
   const unsubscribe = useRef<(() => void) | undefined>(undefined);

   const childs = useMemo(() => Children.toArray(children).filter(child => isValidElement<{ order: number }>(child)), [children]);
   const orders = useMemo<number[]>(() => childs.map(child => child.props.order) ?? [], [childs]);
   const getItems = useEvent(() => childs.map(child => elements.current.get(child.key) ?? null));
   const itemsRef = useMemo(() => ({ get current() { return getItems(); } }), [getItems]);

   const getOrder = (index: number, orders_: number[] | undefined = orders) => orders_?.[index] ?? index;
   const getIndex = (order: number, orders_: number[] | undefined = orders) => orders_?.findIndex((value) => value === order) ?? order;
   const getRef = (order: number) => itemsRef.current[getIndex(order)];

   const updateBoundings = () => {
      if (!itemsRef.current) {
         return undefined;
      }

      const boundings: Box[] = [];
      for (let order = 0; order < itemsRef.current.length; ++order) {
         const elem = getRef(order);
         const client = elem!.getBoundingClientRect();

         if (vertical) {
            boundings[order] = new Box(client.top, client.top + client.height);
         } else {
            boundings[order] = new Box(client.left, client.left + client.width);
         }
      }

      setBoundings(boundings);
      return boundings;
   };

   const onDragStart = useEvent((ref: HTMLDivElement, mousePos: number) => {
      if (!(active ?? true)) {
         return;
      }

      const boundings = updateBoundings();

      if (boundings) {
         for (const element of boundings) {
            const bounding = element;

            if (bounding.Collapse(mousePos)) {
               dragRef.current = ref;
               dragRef.current?.focus()
               break;
            }
         }
      }
   });

   const preventDragScroll = useEvent((event: TouchEvent) => {
      if (touchPress.current && dragRef.current) {
         event.preventDefault();
      }
   });

   const clearTouch = useEvent(() => {
      if (holdTimer.current) {
         clearTimeout(holdTimer.current);
      }

      touchPress.current = undefined;
      unsubscribe.current?.();

      unsubscribe.current = undefined;
      document.removeEventListener('touchmove', preventDragScroll, true);
   });

   const onDragEnd = useEvent(() => {
      clearTouch();
      dragRef.current?.blur()
      dragRef.current = null;
      setBoundings(undefined);
   });

   const onDrag = useEvent((mousePos: number) => {
      if (dragRef.current && boundings) {
         const newOrder = boundings.findIndex((box) => box.Collapse(mousePos));

         if (newOrder < 0) {
            return;
         }

         if (getRef(newOrder) !== dragRef.current) {
            const index = itemsRef.current.findIndex((ref) => ref === dragRef.current);
            const newOrders = orders ? [...orders] : [...itemsRef.current.keys()];
            const oldOrder = getOrder(index, orders);

            if (newOrder > oldOrder) {
               for (let order = oldOrder + 1; order <= newOrder; ++order) {
                  --newOrders[getIndex(order, orders)];
               }
            } else {
               for (let order = newOrder; order < oldOrder; ++order) {
                  ++newOrders[getIndex(order, orders)];
               }
            }

            newOrders[index] = newOrder;

            onOrdersChange?.(newOrders);
         }
      }
   });

   const onPointerMove = useEvent((event: PointerEvent) => {
      if (event.pointerId !== touchPress.current?.id) {
         return;
      }

      if (!(active ?? true)) {
         onDragEnd();
      } else if (dragRef.current) {
         onDrag(vertical ? event.clientY : event.clientX);
      } else if (Math.hypot(event.clientX - touchPress.current.x, event.clientY - touchPress.current.y) > 8) {
         onDragEnd();
      }
   });

   const onPointerEnd = useEvent((event: PointerEvent) => {
      if (event.pointerId === touchPress.current?.id) {
         onDragEnd();
      }
   });

   const onRef = useEvent((element: HTMLDivElement | null) => {
      ref.current = element;

      if (!element) {
         clearTouch();
      }
   });

   const onDragOver = useEvent((event: ReactDragEvent<HTMLDivElement>) => {
      event.preventDefault();
      onDrag(vertical ? event.clientY : event.clientX);
   });

   const onDragEnter = useEvent((event: ReactDragEvent<HTMLDivElement>) => {
      event.preventDefault();
   });

   const onNativeDragStart = useEvent((event: ReactDragEvent<HTMLDivElement>) => {
      if (touchPress.current) {
         event.preventDefault();
      } else {
         onDragStart(event.currentTarget, vertical ? event.clientY : event.clientX);
      }
   });

   const onHold = useEvent(() => {
      const point = touchPress.current;
      if (!ref.current || !point) {
         return;
      }

      onDragStart(point.element, vertical ? point.y : point.x);
      suppressClick.current = dragRef.current !== null;
   });

   const onPointerDown = useEvent((event: ReactPointerEvent<HTMLDivElement>) => {
      if (!event.isPrimary || dragRef.current) {
         return;
      }

      suppressClick.current = false;

      if (event.pointerType !== 'touch' || event.button !== 0 || !(active ?? true)) {
         return;
      }

      clearTouch();

      touchPress.current = {
         x: event.clientX, y: event.clientY, id: event.pointerId, element: event.currentTarget
      };

      unsubscribe.current = listenPointerGesture(onPointerMove, onPointerEnd);
      document.addEventListener('touchmove', preventDragScroll, { capture: true, passive: false });
      holdTimer.current = setTimeout(onHold, 250);
   });

   const onClickCapture = useEvent((event: ReactMouseEvent<HTMLDivElement>) => {
      if (suppressClick.current) {
         event.preventDefault();
         event.stopPropagation();
      }
   });

   const onContextMenu = useEvent((event: ReactMouseEvent<HTMLDivElement>) => {
      if (touchPress.current) {
         event.preventDefault();
      }
   });

   return <div ref={onRef} className={className ?? 'flex flex-col'}
      onDragOver={onDragOver}
      onDragEnter={onDragEnter}>
      <AnimatedOrder orders={orders} itemsRef={itemsRef} vertical={vertical}>
         {
            childs.map(child => {
               return <DraggableItem role="menuitem"
                  itemKey={child.key}
                  elements={elements}
                  draggable={active ?? true}
                  key={child.key}
                  tabIndex={-1}
                  onDragStart={onNativeDragStart}
                  onDragEnd={onDragEnd}
                  onPointerDownCapture={onPointerDown}
                  onClickCapture={onClickCapture}
                  onContextMenu={onContextMenu}
                  {...((elements.current.get(child.key) === dragRef.current && dragRef.current !== undefined) ? { style: { opacity: 0 } } : {})}
               >
                  {child}
               </DraggableItem>;
            })
         }
      </AnimatedOrder>
   </div>;
};