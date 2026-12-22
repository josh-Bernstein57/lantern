import React from 'react';
import { Navigate } from 'react-router-dom';

import layoutManager from 'components/layoutManager';
import ViewManagerPage from 'components/viewManager/ViewManagerPage';

/** Lyrics are part of Lantern's Now playing; the existing page with the interface off. */
const Lyrics = () => {
    if (layoutManager.lantern) return <Navigate replace to='/queue?panel=lyrics' />;
    return <ViewManagerPage controller='lyrics' view='lyrics.html' />;
};

export default Lyrics;
