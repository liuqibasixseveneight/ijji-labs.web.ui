import { Link } from 'react-router-dom';

import { faqs } from '../../../../../content';
import { paths } from '../../../../../router/paths.ts';
import { Accordion, ArtisticFrame, Section, SectionIntro } from '../../../../ui';

export const ServicesFaq = () => (
    <Section id='faq' tone='dark' labelledBy='faq-title'>
        <SectionIntro
            id='faq-title'
            title='FAQ'
            lede={
                <>
                    Straightforward answers to the questions we hear most often. If yours isn&apos;t
                    here,{' '}
                    <Link to={paths.contact} className='link-highlight link-marked link-on-dark'>
                        just ask
                    </Link>
                    .
                </>
            }
        />

        <ArtisticFrame className='bg-white px-6 md:px-10 py-2 [--focus-ring:var(--color-ui-background-primary)]'>
            <Accordion items={faqs} />
        </ArtisticFrame>
    </Section>
);
