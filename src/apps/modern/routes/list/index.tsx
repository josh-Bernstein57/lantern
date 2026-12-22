import React from 'react';
import { useSearchParams } from 'react-router-dom';

import layoutManager from 'components/layoutManager';
import ViewManagerPage from 'components/viewManager/ViewManagerPage';
import { useApi } from 'hooks/useApi';

import LanternList from '../../features/lantern/components/LanternList';

/** Everything of one kind: a genre, a studio, a tag, a folder, what's on now. Lists on another server keep the existing page. */
const List = () => {
    const [ searchParams ] = useSearchParams();
    const { user } = useApi();
    const serverId = searchParams.get('serverId');
    const isHere = !serverId || serverId === 'undefined' || !user || serverId === user.ServerId;

    if (!layoutManager.lantern || !isHere) return <ViewManagerPage controller='list' view='list.html' />;
    // A new list for a new address, even when only its parameters change
    return <LanternList key={searchParams.toString()} searchParams={searchParams} />;
};

export default List;
