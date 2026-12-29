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

import { useMouseRelease, useMouseMove } from '@Events';
import {
   // useMemo,
   useEffect, useState,
   // useCallback, ChangeEvent,
   PropsWithChildren,
   useCallback,
   useRef,
   PointerEvent,
   useMemo,
   Dispatch,
   SetStateAction,
   forwardRef,
   ForwardedRef,
   useImperativeHandle,
   WheelEvent
} from 'react';
import { useEvent } from 'react-use-event-hook';

type SlidderProps = PropsWithChildren<{
   active?: boolean,
   className?: string,
   reset?: boolean,
   value: number,
   oneShot?: boolean,
   defaultValue?: number,
   onChange: (_value: number) => void,
   bounds?: {
      min: number,
      max: number
   },
   range: {
      min: number,
      max: number
   },
   hideTrack?: boolean,
   passiveTrack?: boolean,
   trackCallback?: (_value: number) => void,
}>;

export type SliderRef = Dispatch<SetStateAction<boolean>>;

const SliderImpl = ({ className, active, range, reset, defaultValue, onChange, value, bounds, children, hideTrack, trackCallback, passiveTrack, oneShot }: SlidderProps,
   slidderRef: ForwardedRef<SliderRef | null>) => {
   const trackRef = useRef<HTMLButtonElement>(null);
   const cursorRef = useRef<HTMLButtonElement>(null);
   const marginLeft = useMemo(() =>
      `${((value ?? range.min) - range.min) * 100 / (range.max - range.min)}%`
      , [value, range.min, range.max]);

   const [scrolling, setScrolling] = useState(false);
   const mousePosition = useMouseMove(scrolling);
   const mouseUp = useMouseRelease(scrolling);

   useImperativeHandle<SliderRef, SliderRef>(slidderRef, () => oneShot ? () => { } : setScrolling, [oneShot]);

   const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
   const [lastUpdate, setLastUpdate] = useState(Date.now())

   const notify = useCallback((value: number) => {
      const newValue = Math.max(Math.min(value * (range.max - range.min) + range.min, bounds?.max ?? range.max), bounds?.min ?? range.min);
      onChange(newValue);
   }, [bounds?.max, bounds?.min, onChange, range.max, range.min]);

   useEffect(() => {
      if (mouseUp && scrolling) {
         if (timeout.current) {
            clearTimeout(timeout.current);
         }

         if (!mouseUp.cancelled && trackRef.current && cursorRef.current) {
            const track = trackRef.current.getBoundingClientRect();
            const cursor = cursorRef.current.getBoundingClientRect();
            notify((mouseUp.x - track.left - cursor.width / 2) / (track.width - cursor.width));
         }

         setScrolling(false);
         trackRef.current?.blur();
         cursorRef.current?.blur();
      }
   }, [mouseUp, notify, scrolling]);

   const onTrackRef = useEvent((element: HTMLButtonElement | null) => {
      trackRef.current = element;
      if (!element && timeout.current) clearTimeout(timeout.current);
   });

   useEffect(() => {
      if (reset) {
         onChange(defaultValue ?? range.min);
      }
   }, [reset, onChange, defaultValue, range.min, range.max]);

   useEffect(() => {
      if (mousePosition && scrolling) {
         const bounding = trackRef.current!.getBoundingClientRect();
         const cursorBoundings = cursorRef.current!.getBoundingClientRect();
         if (timeout.current) {
            clearTimeout(timeout.current);
         }

         const update = () => {
            setLastUpdate(Date.now());
            notify((mousePosition.x - bounding.left - (cursorBoundings.width / 2)) / (bounding.width - cursorBoundings.width))
         }

         if (Date.now() > lastUpdate + 10) {
            update()
         } else {
            timeout.current = setTimeout(update, 10);
         }
      }
   }, [lastUpdate, mousePosition, notify, scrolling]);



   const onClick = useCallback((event: PointerEvent<HTMLButtonElement>) => {
      if (!event.isPrimary || event.button !== 0 || !(active ?? true)) return;
      if (trackCallback) {
         const bounding = trackRef.current!.getBoundingClientRect();
         const cursorBoundings = cursorRef.current!.getBoundingClientRect();

         trackCallback((event.clientX - bounding.left - (cursorBoundings.width / 2)) * (range.max - range.min) / (bounding.width - cursorBoundings.width) + range.min)
      } else if (oneShot ?? false) {
         const bounding = trackRef.current!.getBoundingClientRect();
         const cursorBoundings = cursorRef.current!.getBoundingClientRect();

         notify((event.clientX - bounding.left - (cursorBoundings.width / 2)) / (bounding.width - cursorBoundings.width))
      } else {
         setScrolling(true);
      }
   }, [active, trackCallback, oneShot, range.max, range.min, notify]);

   const onPointerDown = useCallback((event: PointerEvent<HTMLButtonElement>) => {
      if (!event.isPrimary || event.button !== 0 || !(active ?? true)) return;
      if ((oneShot ?? false)) {
         const bounding = trackRef.current!.getBoundingClientRect();
         const cursorBoundings = cursorRef.current!.getBoundingClientRect();

         notify((event.clientX - bounding.left - (cursorBoundings.width / 2)) / (bounding.width - cursorBoundings.width))
      } else {
         setScrolling(true);
      }
   }, [active, notify, oneShot]);


   const onWheel = useEvent((event: WheelEvent) => {
      event.preventDefault();

      if (event.deltaY !== 0) {
         notify((value - range.min) / (range.max - range.min) + (event.deltaY < 0 ? 0.001 : -0.001))
      }
   });
   useEffect(() => {
      const cursor = cursorRef.current!;
      const track = trackRef.current!;

      cursor.addEventListener("wheel", onWheel as unknown as EventListener, { passive: false });
      track.addEventListener("wheel", onWheel as unknown as EventListener, { passive: false });

      return () => {
         cursor.removeEventListener("wheel", onWheel as unknown as EventListener)
         track.removeEventListener("wheel", onWheel as unknown as EventListener)
      };
   }, [onWheel]);

   return <div className={"flex flex-row grow select-none " + (className ?? "")}>
      {children}
      <div className={'group/slider relative flex flex-row grow max-w-full pr-[18px] m-auto'}
         style={{ touchAction: 'none' }}>
         <button className={'peer flex flex-row h-7 z-10'
            + (!(active ?? true) ? ' opacity-20' : '')

            + ' w-[18px] min-w-[18px] h-[18px] border-2 rounded-2xl border-white transition-colors duration-100 shadow-md'

            + (scrolling ? ' border-msfs bg-gray-200 drop-shadow-xl' : ' bg-gray-700')

            + ((active ?? true) ?
               ' cursor-pointer'
               + ' group-hover/slider:border-msfs group-hover/slider:bg-gray-200 group-hover/slider:drop-shadow-xl'
               + ' group-focus-within/slider:border-msfs group-focus-within/slider:bg-gray-200 group-focus-within/slider:drop-shadow-xl'
               + ' hocus:border-msfs hocus:bg-gray-200 hocus:drop-shadow-xl'
               : ' pointer-events-none')
         }
            style={{ marginLeft: marginLeft }}
            onPointerDown={onPointerDown}
            disabled={!(active ?? true)}
            ref={cursorRef}
         >
         </button>
         <div className='absolute z-0 left-0 top-0 right-0 bottom-0 flex flex-row grow'>
            <button className={'flex flex-row grow bg-transparent border-transparent h-full'
               + ((active ?? true)
                  ? ' group-hover/slider:drop-shadow-xl group-focus-within/slider:drop-shadow-xl'
                  : ' opacity-30')

               + (scrolling ? ' drop-shadow-xl' : '')
               + ((passiveTrack || (hideTrack && !trackCallback)) ? ' pointer-events-none' : '')
            }
               tabIndex={-1}
               ref={onTrackRef}
               onPointerDown={onClick}
               disabled={!(active ?? true)}
            >
               <div className={'flex flex-row grow transition-all duration-100 bg-gray-700 shadow-md h-[8px] m-auto'
                  + ' rounded-sm border-2 border-gray-900'
                  + ((active ?? true) ? ' group-hover/slider:border-msfs group-focus-within/slider:border-msfs' : '')
                  + (scrolling ? ' border-msfs' : '')
                  + (hideTrack ? ' opacity-0' : '')
               }
               />
            </button>
         </div>
      </div>
   </div>;
};

export const Slider = forwardRef<SliderRef, SlidderProps>(SliderImpl);