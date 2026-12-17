/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import expect from 'expect';
import { Provider } from 'react-redux';
import { createStore, combineReducers } from 'redux';

import ToggleButton from '../ToggleButton';
import controls from '../../../reducers/controls';
import Localized from '../../../components/I18N/Localized';
import english from '../../../translations/data.en-US.json';

describe('Search ToggleButton', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });

    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById("container"));
        document.body.innerHTML = '';
        setTimeout(done);
    });

    it('exposes a localized name and the expanded state of the search bar', () => {
        const store = createStore(combineReducers({ controls }), {});
        ReactDOM.render(
            <Provider store={store}>
                <Localized locale={english.locale} messages={english.messages}>
                    <ToggleButton/>
                </Localized>
            </Provider>,
            document.getElementById("container"));
        const buttons = document.querySelectorAll('#container button');
        expect(buttons.length).toBe(1);
        const button = buttons[0];
        expect(button.getAttribute('aria-label')).toBe('Search by location name');
        expect(button.getAttribute('aria-expanded')).toBe('false');

        act(() => button.click());
        expect(store.getState().controls.search.enabled).toBe(true);
        expect(button.getAttribute('aria-expanded')).toBe('true');

        act(() => button.click());
        expect(store.getState().controls.search.enabled).toBe(false);
        expect(button.getAttribute('aria-expanded')).toBe('false');
    });
});
