import type { ProcessTableProps } from './types.ts';

export const ProcessTable = ({ steps }: ProcessTableProps) => {
    return (
        <div data-motion='stagger' className='w-full mx-auto'>
            <div className='hidden md:grid md:grid-cols-[3.5rem_1fr_1.6fr] gap-x-10 pb-4 border-b border-neutral-200'>
                <span className='text-xs font-bold tracking-[0.2em] uppercase text-neutral-500'>
                    Step
                </span>
                <span className='text-xs font-bold tracking-[0.2em] uppercase text-neutral-500'>
                    Phase
                </span>
                <span className='text-xs font-bold tracking-[0.2em] uppercase text-neutral-500'>
                    What happens
                </span>
            </div>

            {steps.map((step, index) => (
                // In focus (`is-focused`) while it crosses the reading line: its number darkens
                // and a short rule draws in beneath it.
                <div
                    key={step.number}
                    data-motion-focus
                    className='group/step relative py-6 md:py-7 grid grid-cols-[3.5rem_1fr] md:grid-cols-[3.5rem_1fr_1.6fr] gap-x-6 md:gap-x-10 gap-y-2'
                >
                    {/* The rules between rows, drawn in from the left as each row arrives. */}
                    {index === 0 && (
                        <span
                            aria-hidden='true'
                            data-motion-part='rule'
                            className='absolute inset-x-0 top-0 h-px bg-neutral-200'
                        />
                    )}
                    {index < steps.length - 1 && (
                        <span
                            aria-hidden='true'
                            data-motion-part='rule'
                            className='absolute inset-x-0 bottom-0 h-px bg-neutral-100'
                        />
                    )}

                    <span
                        data-motion-part='fade'
                        className='text-sm font-semibold text-neutral-500 transition-colors duration-500 group-[.is-focused]/step:text-ui-background-primary row-span-2 md:row-span-1 flex items-start md:items-center'
                    >
                        <span className='relative'>
                            {step.number}
                            <span
                                aria-hidden='true'
                                className='absolute left-0 -bottom-1.5 h-0.5 w-full origin-left scale-x-0 bg-current transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-[.is-focused]/step:scale-x-100'
                            />
                        </span>
                    </span>

                    <span
                        data-motion-part='fade'
                        className='text-base sm:text-lg font-semibold text-ui-background-primary leading-snug flex items-center'
                    >
                        {step.title}
                    </span>

                    {/* A fade, not line by line: it's a flex box, so its lines would sit side by side. */}
                    <p
                        data-motion-part='fade'
                        className='col-start-2 md:col-start-3 text-sm sm:text-base text-neutral-500 leading-relaxed flex items-center'
                    >
                        {step.description}
                    </p>
                </div>
            ))}
        </div>
    );
};
