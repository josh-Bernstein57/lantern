import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import React, { type FC } from 'react';

import { useLayoutMode } from 'components/ui';
import globalize from 'lib/globalize';
import { toLocaleDateString } from 'scripts/datetime';

import { getPersonFacts } from '../../utils/person';

// Birth and death dates are days, stored at midnight UTC: shown in UTC so they don't slip a day
const formatDay = (date: Date) => toLocaleDateString(date, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

/** "Born: 17 October 1882", "Died: 16 August 1956 (73 years old)", and where they were born. */
const PersonFacts: FC<{ person: BaseItemDto }> = ({ person }) => {
    const layout = useLayoutMode();
    const { born, died, age, birthPlace } = getPersonFacts(person);
    const ageText = age !== undefined ? ` ${globalize.translate('AgeValue', age)}` : '';
    const lines = [
        born && globalize.translate('BirthDateValue', formatDay(born)) + (died ? '' : ageText),
        died && globalize.translate('DeathDateValue', formatDay(died)) + ageText,
        birthPlace && globalize.translate('BirthPlaceValue', birthPlace)
    ].filter((line): line is string => !!line);
    if (!lines.length) return null;

    return (
        <Box sx={{ mb: '16px', color: 'rgba(255, 255, 255, 0.9)', fontSize: layout === 'tv' ? '1.1rem' : '0.95rem' }}>
            {lines.map(line => <Typography key={line} component='p' sx={{ fontSize: 'inherit', lineHeight: 1.6 }}>{line}</Typography>)}
        </Box>
    );
};

export default PersonFacts;
