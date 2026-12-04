
/*
 * Copyright 2025, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import React from 'react';
import ReactDOM from 'react-dom';
import expect from 'expect';
import ResourceCardActionButtons from '../ResourceCardActionButtons';

describe('ResourceCardActionButtons component', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });
    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById('container'));
        document.body.innerHTML = '';
        setTimeout(done);
    });
    it('should render with default', () => {
        ReactDOM.render(<ResourceCardActionButtons />, document.getElementById('container'));
        const resourceCardActionButtons = document.querySelector('.ms-resource-card-action-buttons');
        expect(resourceCardActionButtons).toBeTruthy();
    });
    it('should render data-ms-id on toggle and options', () => {
        const spy = expect.createSpy();
        const Option = ({ dataMsIdPrefix, component: ItemComponent }) => {
            spy(dataMsIdPrefix);
            return <ItemComponent labelId="edit" dataMsId={`${dataMsIdPrefix}-edit`} />;
        };
        ReactDOM.render(<ResourceCardActionButtons
            dataMsIdPrefix="resource-card-1"
            resource={{ id: 1 }}
            options={[{ name: 'edit', Component: Option }]}
        />, document.getElementById('container'));
        const container = document.getElementById('container');
        const toggle = container.querySelector('[data-ms-id="resource-card-1-actions"]');
        expect(toggle).toExist();
        expect(toggle.getAttribute('class')).toInclude('dropdown-toggle');
        expect(spy).toHaveBeenCalledWith('resource-card-1');
        expect(container.querySelector('.ms-card-dropdown [data-ms-id="resource-card-1-edit"]')).toExist();
    });
});
