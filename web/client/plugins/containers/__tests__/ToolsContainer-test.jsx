/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import React from 'react';
import ReactDOM from 'react-dom';
import expect from 'expect';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import ToolsContainer from '../ToolsContainer';

describe('ToolsContainer', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });
    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById('container'));
        document.body.innerHTML = '';
        setTimeout(done);
    });
    it('should pass dataMsId only to the tools that define it', () => {
        const store = createStore(() => ({ controls: {} }));
        const Tool = (props) => (
            <button
                className="test-tool"
                data-ms-id={props.dataMsId}
                data-has-ms-id={Object.keys(props).includes('dataMsId') ? 'true' : 'false'}
            />
        );
        ReactDOM.render(
            <Provider store={store}>
                <ToolsContainer
                    id="test-tools"
                    stateSelector="test-tools"
                    tool={Tool}
                    tools={[{ name: 'tool1' }, { name: 'tool2', dataMsId: 'test-tool-2' }]}
                />
            </Provider>,
            document.getElementById('container')
        );
        const tools = document.querySelectorAll('.test-tool');
        expect(tools.length).toBe(2);
        expect(tools[0].getAttribute('data-has-ms-id')).toBe('false');
        expect(tools[1].getAttribute('data-has-ms-id')).toBe('true');
        expect(tools[1].getAttribute('data-ms-id')).toBe('test-tool-2');
    });
});
