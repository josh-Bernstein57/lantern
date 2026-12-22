import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import toast from 'components/toast/toast';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import type { DisplaySettingsValues } from '../types/displaySettingsValues';
import { useDisplaySettings } from './useDisplaySettings';

type UpdateField = {
    name: keyof DisplaySettingsValues;
    value: string | boolean;
};

export function useDisplaySettingForm() {
    const [urlParams] = useSearchParams();
    const { user } = useApi();
    const {
        displaySettings,
        loading,
        saveDisplaySettings
    } = useDisplaySettings({ userId: urlParams.get('userId') || user?.Id || null });
    const [formValues, setFormValues] = useState<DisplaySettingsValues>();

    useEffect(() => {
        if (!loading && displaySettings && !formValues) {
            setFormValues(displaySettings);
        }
    }, [formValues, loading, displaySettings]);

    const updateField = useCallback(({ name, value }: UpdateField) => {
        if (formValues) {
            setFormValues({
                ...formValues,
                [name]: value
            });
        }
    }, [formValues, setFormValues]);

    const submitChanges = useCallback(async () => {
        if (formValues) {
            // The router picks the app at startup, so switching the Lantern interface needs a reload. It's stored on
            // this device, so reload even if the server rejects part of the save.
            const lanternChanged = displaySettings?.lanternInterface !== formValues.lanternInterface;
            try {
                await saveDisplaySettings(formValues);
                toast(globalize.translate('SettingsSaved'));
            } finally {
                if (lanternChanged) window.location.reload();
            }
        }
    }, [displaySettings, formValues, saveDisplaySettings]);

    return {
        loading,
        values: formValues,
        submitChanges,
        updateField
    };
}
