/**
 * Copyright 2020, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import React from 'react';
import ReactDOM from 'react-dom';
import expect from 'expect';

import SearchBarToolbar from '../SearchBarToolbar';
import Localized from '../../I18N/Localized';
import english from '../../../translations/data.en-US.json';

describe('SearchBarToolbar component', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });

    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById("container"));
        document.body.innerHTML = '';
        setTimeout(done);
    });

    it('SearchBarToolbar with defaults', () => {
        ReactDOM.render(<SearchBarToolbar/>, document.getElementById("container"));
        const rootSpan = document.getElementsByClassName('search-toolbar-options')[0];
        expect(rootSpan).toExist();
    });

    it('sets the aria-label of the buttons from the tooltip message or from the given label', () => {
        ReactDOM.render(
            <Localized locale={english.locale} messages={english.messages}>
                <SearchBarToolbar toolbarButtons={[
                    {glyph: 'search', tooltipId: 'search.addressSearch'},
                    {glyph: 'search-coords', tooltipId: 'search.addressSearch', 'aria-label': 'search.coordinatesSearch'},
                    {glyph: 'cog', 'aria-label': 'Custom label'},
                    {glyph: '1-close'}
                ]}/>
            </Localized>,
            document.getElementById("container"));
        const buttons = [...document.querySelectorAll('.search-toolbar-options button')];
        expect(buttons.map(button => button.getAttribute('aria-label'))).toEqual([
            'Search by location name',
            'Search by coordinates',
            'Custom label',
            null
        ]);
    });
});
