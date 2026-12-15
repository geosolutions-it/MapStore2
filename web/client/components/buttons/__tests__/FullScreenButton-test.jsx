/**
 * Copyright 2017, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import expect from 'expect';

import React from 'react';
import ReactDOM from 'react-dom';
import { Simulate } from 'react-dom/test-utils';
import Localized from '../../I18N/Localized';
import english from '../../../translations/data.en-US.json';
import FullScreenButton from '../FullScreenButton';

describe("test the FullScreenButton", () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });

    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById("container"));
        document.body.innerHTML = '';
        setTimeout(done);
    });

    it('test default properties', () => {
        const tb = ReactDOM.render(<FullScreenButton/>, document.getElementById("container"));
        expect(tb).toExist();

        const tbNode = ReactDOM.findDOMNode(tb);
        expect(tbNode).toExist();
        expect(tbNode.id).toBe('fullscreen-btn');
        expect(tbNode).toExist();
        expect(tbNode.className.indexOf('primary') >= 0).toBe(true);
    });

    it('sets a localized aria-label that follows the active state', () => {
        const render = (props) => ReactDOM.render(
            <Localized locale={english.locale} messages={english.messages}>
                <FullScreenButton {...props}/>
            </Localized>,
            document.getElementById("container"));
        const getLabel = () => document.getElementById('fullscreen-btn').getAttribute('aria-label');

        render({active: false});
        expect(getLabel()).toBe('Switch to full screen');
        render({active: true});
        expect(getLabel()).toBe('Exit full screen');
        render({active: true, 'aria-label': 'Custom label'});
        expect(getLabel()).toBe('Custom label');
        render({active: true, 'aria-label': 'Custom label', btnConfig: {'aria-label': 'From config'}});
        expect(getLabel()).toBe('From config');
    });

    it('uses a tooltip id based on the button id', () => {
        ReactDOM.render(
            <Localized locale={english.locale} messages={english.messages}>
                <FullScreenButton/>
            </Localized>,
            document.getElementById("container"));
        const button = document.getElementById('fullscreen-btn');
        expect(document.querySelectorAll('[role="tooltip"]').length).toBe(0);

        Simulate.mouseOver(button);

        const tooltips = [...document.querySelectorAll('[role="tooltip"]')];
        expect(tooltips.map(({id, textContent}) => [id, textContent])).toEqual([
            ['fullscreen-btn-tooltip', 'Switch to full screen']
        ]);
        expect(button.getAttribute('aria-describedby')).toBe('fullscreen-btn-tooltip');
    });
});
