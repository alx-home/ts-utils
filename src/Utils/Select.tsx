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

import {
   PropsWithChildren, useRef, useMemo, Children, isValidElement, useState,
   ReactElement, useCallback, KeyboardEvent, ReactNode, RefObject, useEffect, FocusEvent,
   useLayoutEffect
} from 'react';

import Arrow from '@images/arrow.svg?react';
import { Scroll } from '../main';

/** Gap kept between the options list and the edges of the area it is constrained to. */
const DROPDOWN_MARGIN = 8;
/** The options list never grows taller than this, in rem. */
const DROPDOWN_MAX_HEIGHT_REM = 24;
/** Vertical padding, borders and scrollbar padding added around the options themselves. */
const DROPDOWN_CHROME_HEIGHT = 20;

export type OptionProps<Id> = PropsWithChildren<{
   id: Id
}>;
export const Option = <Id,>({ children }: OptionProps<Id>) => {
   return children
}

export function Select<Id>({ children, close, className, active, disabled, value, onChange, expend }: PropsWithChildren<{
   className?: string,
   active: boolean,
   disabled?: boolean,
   close?: boolean,
   value: Id,
   onChange: (_value: Id) => void,
   expend?: 'top' | 'bottom'
}>) {
   const [open, setOpen] = useState(false);
   const elemRef = useRef<HTMLButtonElement | null>(null);
   const parentRef = useRef<HTMLDivElement | null>(null);
   const [focusTime, setFocusTime] = useState<Date>(new Date());
   const [maxHeight, setMaxHeight] = useState<number>();
   const [placement, setPlacement] = useState<'top' | 'bottom'>(expend ?? 'bottom');
   const naturalSizeRef = useRef<HTMLDivElement | null>(null);
   const panelRef = useRef<HTMLDivElement | null>(null);
   const style = useMemo(() => "bg-gray-700 shadow-md rounded-sm border-gray-900"
      + ((disabled ?? false) ? ' opacity-30' : ' group-hocus:bg-gray-800 group-hocus:drop-shadow-xl group-hocus:border-msfs group-has-[:focus]:border-msfs group-has-[:hover]:border-msfs cursor-pointer'), [disabled]);

   const childs = useMemo(() =>
      Children.toArray(children)
         .filter(child => isValidElement(child))
         .filter(child => child.type === Option<Id>) as ReactElement<OptionProps<Id>>[], [children]);

   const optionsRef = useMemo((): RefObject<HTMLButtonElement | null>[] =>
      childs.map(() => ({
         current: null
      }))
      , [childs]);

   const onBlur = useCallback((e: FocusEvent<HTMLButtonElement>) => {
      const delta = Date.now() - focusTime.getTime();

      if (e.relatedTarget !== elemRef.current
         && !optionsRef.some(elem => elem.current === e.relatedTarget)
      ) {
         if (delta > 100) {
            setOpen(false)
         }
      }
   }, [focusTime, optionsRef]);

   const onFocus = useCallback(() => {
      setFocusTime(new Date());
   }, []);

   /** Focus an option without moving the page: focusing an element that is out of view makes the
    * browser scroll every scrollable ancestor, which shifts the whole layout. The outer scroll
    * positions are restored, and the list's own scroller is the only one allowed to move, so the
    * focused option gets revealed inside the list. */
   const focusOption = useCallback((target: HTMLElement | null | undefined) => {
      if (!target) {
         return;
      }

      const panel = panelRef.current;
      const saved: { elem: HTMLElement, top: number, left: number }[] = [];
      let scroller: HTMLElement | null = null;

      for (let node = target.parentElement; node; node = node.parentElement) {
         if (panel?.contains(node)) {
            scroller ??= node.scrollHeight > node.clientHeight ? node : null;
         } else {
            saved.push({ elem: node, top: node.scrollTop, left: node.scrollLeft });
         }
      }

      target.focus({ preventScroll: true });

      // `preventScroll` is not supported by the targeted browsers: restore the scroll positions.
      saved.forEach(({ elem, top, left }) => {
         if (elem.scrollTop !== top) {
            elem.scrollTop = top;
         }

         if (elem.scrollLeft !== left) {
            elem.scrollLeft = left;
         }
      });

      // Reveal the option in the list, the scroll being disabled on focus above.
      if (scroller) {
         const targetRect = target.getBoundingClientRect();
         const scrollerRect = scroller.getBoundingClientRect();

         if (targetRect.top < scrollerRect.top) {
            scroller.scrollTop -= scrollerRect.top - targetRect.top;
         } else if (targetRect.bottom > scrollerRect.bottom) {
            scroller.scrollTop += targetRect.bottom - scrollerRect.bottom;
         }
      }
   }, []);

   /** Choose the side and clamp the list height to the space its container can display.
    * `expend` is honoured as long as the whole list fits there; the other side is only used
    * when shrinking would be required. Only these two numbers are computed here, the
    * positioning itself stays pure CSS. */
   const updateLayout = useCallback(() => {
      const elem = elemRef.current;
      if (!elem) {
         return;
      }

      let clip = { top: 0, bottom: window.innerHeight };
      let node = elem.parentElement;

      while (node && node !== document.body) {
         const computed = window.getComputedStyle(node);

         if (computed.overflowY !== 'visible') {
            clip = node.getBoundingClientRect();
            break;
         }

         node = node.parentElement;
      }

      const rect = elem.getBoundingClientRect();
      const rootFontSize = Number.parseFloat(window.getComputedStyle(document.documentElement).fontSize) || 16;
      const cap = Math.min(
         DROPDOWN_MAX_HEIGHT_REM * rootFontSize,
         clip.bottom - clip.top - 2 * DROPDOWN_MARGIN
      );

      const spaceAbove = Math.max(0, rect.top - clip.top - DROPDOWN_MARGIN);
      const spaceBelow = Math.max(0, clip.bottom - rect.bottom - DROPDOWN_MARGIN);

      // Unconstrained height of the list: the hidden clone keeps the same options.
      const naturalSize = naturalSizeRef.current;
      const contentHeight = naturalSize
         ? Array.from(naturalSize.querySelectorAll('button'))
            .reduce((total, option) => total + option.offsetHeight, 0)
         + DROPDOWN_CHROME_HEIGHT
         : 0;
      // Height really needed: the list is never bigger than its cap, so hitting the cap is not shrinking.
      const neededHeight = Math.min(cap, contentHeight);

      // Preferred side first, as long as no shrinking is needed there.
      const preferred: 'top' | 'bottom' = expend ?? 'bottom';
      const other: 'top' | 'bottom' = preferred === 'top' ? 'bottom' : 'top';
      const spaceOf = (side: 'top' | 'bottom') => (side === 'top' ? spaceAbove : spaceBelow);
      const fits = (side: 'top' | 'bottom') => neededHeight > 0 && neededHeight <= spaceOf(side);

      let nextPlacement: 'top' | 'bottom';
      if (fits(preferred)) {
         nextPlacement = preferred;
      } else if (fits(other)) {
         nextPlacement = other;
      } else {
         nextPlacement = spaceOf(other) > spaceOf(preferred) ? other : preferred;
      }

      setPlacement(current => (current === nextPlacement ? current : nextPlacement));
      setMaxHeight(Math.floor(Math.min(cap, spaceOf(nextPlacement))));
   }, [expend]);

   useLayoutEffect(() => {
      if (!open) {
         return;
      }

      updateLayout();

      // Capture phase: scroll events do not bubble, and the trigger may sit in a scrolled container.
      window.addEventListener('resize', updateLayout);
      window.addEventListener('scroll', updateLayout, true);

      return () => {
         window.removeEventListener('resize', updateLayout);
         window.removeEventListener('scroll', updateLayout, true);
      };
   }, [open, updateLayout]);

   const preventDefault = useCallback((e: KeyboardEvent<HTMLButtonElement>) => {
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'ArrowDown' || e.code === 'ArrowUp') {
         e.stopPropagation()
         e.preventDefault()
      }
   }, []);

   const onKey = useCallback((e: KeyboardEvent<HTMLButtonElement>) => {
      preventDefault(e);

      if (e.code === 'ArrowLeft') {
         elemRef.current?.focus()
         setOpen(false);
      } else if (e.code === 'ArrowRight') {
         setOpen(true);
      } else if (e.code === 'ArrowDown') {
         setOpen(true);
         const index = optionsRef.findIndex(elem => document.activeElement === elem.current)
         if (index !== -1) {
            focusOption(optionsRef[(index + 1) % optionsRef.length].current);
         } else if (open) {
            focusOption(optionsRef[0]?.current);
         }
      } else if (e.code === 'ArrowUp') {
         setOpen(true);
         let index = optionsRef.findIndex(elem => document.activeElement === elem.current)
         if (index !== -1) {
            if (index === 0) {
               index = optionsRef.length - 1;
            } else {
               --index;
            }
            focusOption(optionsRef[index].current);
         } else if (open) {
            focusOption(optionsRef[optionsRef.length - 1]?.current);
         }
      }
   }, [open, optionsRef, preventDefault, focusOption]);

   useEffect(() => {
      if (close) {
         setOpen(false)
      }
   }, [close])

   const options = useCallback((refs?: RefObject<HTMLButtonElement | null>[]) => {
      const items = childs.map((child, index) =>
         <button key={child.props.id as string}
            ref={refs?.[index]}
            className='option shrink-0 py-1 px-2 border-2 border-transparent text-ellipsis overflow-x-hidden line-clamp-1 hocus:border-msfs'
            onClick={() => {
               elemRef.current?.focus()
               onChange(child.props.id)
               setOpen(false)
            }}
            onMouseUp={() => {
               elemRef.current?.blur()
            }}
            onMouseDown={onFocus}
            onFocus={onFocus}
            onBlur={onBlur}
            onKeyDown={preventDefault}
            onKeyUp={onKey}
         >
            {child.props.children}
         </button>);

      return <div
         className={`options box-border flex min-h-0 max-h-full flex-col border-x-2 overflow-hidden ${style} 
         ${open ? 'pointer-events-auto' : 'pointer-events-none !max-h-0'}
         ${placement === 'top' ? 'border-t-2 rounded-b-none' : 'border-b-2 rounded-t-none'} 
         focus:[&:hover>*:not(:hover)]:border-transparent `}>
         {refs
            ? <Scroll className='flex-col min-h-0 max-h-full p-1 pr-2.5'>{items}</Scroll>
            : <div className='flex flex-col p-1 pr-2.5'>{items}</div>}
      </div>;
   }, [childs, elemRef, onChange, onFocus, onBlur, onKey, preventDefault, style, placement, open]);


   const labels = useMemo(() => childs.reduce((result, child) => {
      result.set(child.props.id, child.props.children);
      return result;
   }, new Map<Id, ReactNode>()), [childs]);

   const toggle = useCallback(() => {
      setOpen(open => !open)
   }, []);

   useEffect(() => {
      if (open) {
         focusOption(optionsRef.find(elem => elem.current?.textContent === labels.get(value))?.current);
      }
   }, [focusOption, labels, open, optionsRef, value]);

   const openCornerClass = open ? (placement === 'top' ? ' rounded-t-none' : ' rounded-b-none') : '';
   const arrowRotateClass = open ? (placement === 'top' ? ' rotate-90' : ' -rotate-90') : '';

   return <div ref={parentRef} className={"flex flex-col group grow max-w-full " + (className ?? "")}>
      <div className='relative flex flex-col grow max-w-full'>
         <button className={`option py-1 min-h-fit flex flex-row grow border-2 
      max-w-full ${style} rounded-r-none${openCornerClass}`}
            ref={elemRef}
            onClick={toggle}
            onFocus={onFocus}
            onBlur={onBlur}
            onKeyUp={onKey}
            onKeyDown={preventDefault}
            disabled={(disabled ?? false) || !(active ?? true)}>
            <div className={'grow max-w-full overflow-x-hidden pl-4 pr-2'}>
               <div className={style + ' w-full max-w-full text-sm text-white text-center justify-center'} >
                  <div className='w-full text-ellipsis overflow-x-hidden line-clamp-1'>{labels.get(value)}</div>
               </div>
            </div>
            <div className={`flex flex-col min-w-0 shrink-0 w-5 h-4 
            rounded-l-none m-auto ${style} shadow-none${openCornerClass}`}>
               <Arrow width={'100%'} height={'100%'} className={'transition-all m-auto' + arrowRotateClass} />
            </div>
         </button>
         <div
            ref={panelRef}
            inert={!open}
            style={maxHeight === undefined ? undefined : { maxHeight }}
            className={`pointer-events-none absolute left-0 right-0 z-50 flex flex-col duration-300 transition-opacity${placement === 'top'
               ? ' bottom-full justify-end'
               : ' top-full justify-start'
               }${open ? '' : ' opacity-0'}`}>
            {options(optionsRef)}
         </div>
         {/* Keeps min width to fit options, and gives the unconstrained height of the list. */}
         <div ref={naturalSizeRef} className={'block h-0 max-h-0 opacity-0 overflow-x-hidden pl-4 pr-2'} inert={true}>
            {options()}
         </div>
      </div>
   </div>;
};

export default Select;
