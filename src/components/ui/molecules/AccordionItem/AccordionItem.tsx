import type { AccordionItemProps } from './types.ts';

export const AccordionItem = ({ question, answer, isOpen, onToggle }: AccordionItemProps) => (
    <div>
        <button
            onClick={onToggle}
            className='w-full text-left py-6 flex items-center justify-between gap-6 group cursor-pointer'
            aria-expanded={isOpen}
        >
            <span className='text-lg font-medium text-ui-background-primary group-hover:text-neutral-600 transition-colors'>
                {question}
            </span>
            <span
                data-motion-part='pop'
                className={`shrink-0 w-8 h-8 rounded-full border border-neutral-200 flex items-center justify-center text-neutral-500 transition-transform duration-300 ${
                    isOpen ? 'rotate-45' : ''
                }`}
                aria-hidden='true'
            >
                <svg
                    width='12'
                    height='12'
                    viewBox='0 0 12 12'
                    fill='none'
                    xmlns='http://www.w3.org/2000/svg'
                >
                    <path
                        d='M6 1V11M1 6H11'
                        stroke='currentColor'
                        strokeWidth='1.5'
                        strokeLinecap='round'
                    />
                </svg>
            </span>
        </button>

        {/* Opens to the answer's own height (a grid row growing from 0 to 1fr), and the
        answer rises into place a beat behind. */}
        <div
            className={`grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
            }`}
        >
            <div className='overflow-hidden'>
                <div
                    className={`pb-6 text-base text-neutral-600 leading-relaxed max-w-2xl transition-[translate,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        isOpen ? 'translate-y-0 opacity-100 delay-100' : '-translate-y-2 opacity-0'
                    }`}
                >
                    {answer}
                </div>
            </div>
        </div>
    </div>
);
