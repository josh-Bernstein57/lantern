import Button from '@mui/material/Button';
import { SelectChangeEvent } from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import React, { type FC, useCallback, useEffect, useRef } from 'react';

import { DisplayPreferences } from './DisplayPreferences';
import { ItemDetailPreferences } from './ItemDetailPreferences';
import { LanternPreferences } from './LanternPreferences';
import { LibraryPreferences } from './LibraryPreferences';
import { useDisplaySettingForm } from '../hooks/useDisplaySettingForm';
import { LocalizationPreferences } from './LocalizationPreferences';
import { NextUpPreferences } from './NextUpPreferences';
import type { DisplaySettingsValues } from '../types/displaySettingsValues';
import layoutManager from 'components/layoutManager';
import LoadingComponent from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import globalize from 'lib/globalize';

/** Long enough to type a value, or go through several options, in one save. */
const AUTO_SAVE_DELAY = 1000;

interface DisplaySettingsFormProps {
    /** Saves a moment after each change, without a button. */
    isAutoSaved?: boolean;
}

const DisplaySettingsForm: FC<DisplaySettingsFormProps> = ({ isAutoSaved = false }) => {
    const {
        loading,
        submitChanges,
        updateField,
        values
    } = useDisplaySettingForm();

    const handleSubmitForm = useCallback((e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        void submitChanges();
    }, [submitChanges]);

    const handleFieldChange = useCallback((e: SelectChangeEvent | React.SyntheticEvent) => {
        const target = e.target as HTMLInputElement;
        const fieldName = target.name as keyof DisplaySettingsValues;
        const fieldValue = target.type === 'checkbox' ? target.checked : target.value;

        if (values?.[fieldName] !== fieldValue) {
            updateField({
                name: fieldName,
                value: fieldValue
            });
        }
    }, [updateField, values]);

    // A remote's OK is Enter, which browsers don't tick boxes with
    const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLFormElement>) => {
        const target = e.target as HTMLInputElement;
        if (layoutManager.tv && e.key === 'Enter' && target.type === 'checkbox') {
            e.preventDefault();
            target.click();
        }
    }, []);

    const loadedValues = useRef<DisplaySettingsValues | null>(null);
    useEffect(() => {
        if (!isAutoSaved || !values) return;
        loadedValues.current ??= values;
        if (values === loadedValues.current) return;
        const timer = setTimeout(() => {
            loadedValues.current = values;
            void submitChanges();
        }, AUTO_SAVE_DELAY);
        return () => clearTimeout(timer);
    }, [ isAutoSaved, submitChanges, values ]);

    if (loading || !values) {
        return <LoadingComponent />;
    }

    return (
        <Page
            className='libraryPage userPreferencesPage noSecondaryNavPage'
            id='displayPreferencesPage'
            title={globalize.translate('Display')}
        >
            <div className='settingsContainer padded-left padded-right padded-bottom-page'>
                {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- for the boxes in it */}
                <form
                    onSubmit={handleSubmitForm}
                    onKeyDown={handleKeyDown}
                    style={{ margin: 'auto' }}
                >
                    <Stack spacing={4}>
                        <LocalizationPreferences
                            onChange={handleFieldChange}
                            values={values}
                        />
                        <DisplayPreferences
                            onChange={handleFieldChange}
                            values={values}
                        />
                        <LibraryPreferences
                            onChange={handleFieldChange}
                            values={values}
                        />
                        {layoutManager.lantern && <LanternPreferences onChange={handleFieldChange} values={values} />}
                        <NextUpPreferences
                            onChange={handleFieldChange}
                            values={values}
                        />
                        <ItemDetailPreferences
                            onChange={handleFieldChange}
                            values={values}
                        />

                        {!isAutoSaved && (
                            <Button
                                type='submit'
                                size='large'
                            >
                                {globalize.translate('Save')}
                            </Button>
                        )}
                    </Stack>
                </form>
            </div>
        </Page>
    );
};

export default DisplaySettingsForm;
