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

import { PropsWithChildren, MouseEvent, MouseEventHandler, memo } from 'react';
import { useEvent } from 'react-use-event-hook';

export const Button = memo(function Button({ children, onClick, className, buttonClass, active, disabled, title }: PropsWithChildren<{
   onClick?: MouseEventHandler<HTMLButtonElement>,
   className?: string,
   /** Classes for the button element itself, when its default look must be overridden. */
   buttonClass?: string,
   active: boolean,
   disabled?: boolean,
   title?: string
}>) {
   const handleClick = useEvent((event: MouseEvent<HTMLButtonElement>) => {
      if (event.detail > 0) {
         event.currentTarget.blur();
      }

      onClick?.(event);
   });

   return <button className={
      "group grow bg-gray-700 p-1 shadow-md flex rounded-sm border-2"
      + " border-gray-900 overflow-hidden"
      + (buttonClass ? ` ${buttonClass}` : '')
      + ((!(disabled ?? false))
         ? ' hocus:bg-gray-800 hocus:drop-shadow-xl'
         + ' hocus:border-msfs has-[:focus]:border-msfs has-[:hover]:border-msfs cursor-pointer'
         : ' opacity-30')}
      title={title}
      onClick={handleClick}
      disabled={(disabled ?? false) || !(active ?? true)}>
      <div className={'line-clamp-1 w-[100%] overflow-ellipsis text-sm text-white ' + (className ?? "")} >
         {children}
      </div>
   </button>;
});