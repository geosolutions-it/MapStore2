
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
import { waitFor } from '@testing-library/react';
import DetailsThumbnail from '../DetailsThumbnail';
import { act, Simulate } from 'react-dom/test-utils';
import { THUMBNAIL_DATA_KEY } from '../../../../utils/GeostoreUtils';

describe('DetailsThumbnail component', () => {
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
        ReactDOM.render(<DetailsThumbnail />, document.getElementById('container'));
        const detailsThumbnail = document.querySelector('.ms-details-thumbnail');
        expect(detailsThumbnail).toBeTruthy();
    });
    it('should render an image while not editing', () => {
        ReactDOM.render(<DetailsThumbnail
            thumbnail={'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='}
        />, document.getElementById('container'));
        const detailsThumbnail = document.querySelector('.ms-details-thumbnail');
        expect(detailsThumbnail).toBeTruthy();
        const img = detailsThumbnail.querySelector('img');
        expect(img.getAttribute('src')).toBe('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==');
    });
    it('should render the thumbnail component while editing', (done) => {
        ReactDOM.render(<DetailsThumbnail
            editing
            onChange={(value) => {
                try {
                    expect(value.indexOf('data:image/png;base64')).toBe(0);
                } catch (e) {
                    done(e);
                }
                done();
            }}
        />, document.getElementById('container'));
        const detailsThumbnail = document.querySelector('.ms-details-thumbnail');
        expect(detailsThumbnail).toBeTruthy();
        const buttons = detailsThumbnail.querySelectorAll('button');
        expect(buttons.length).toBe(2);
        const input = detailsThumbnail.querySelectorAll('input');
        expect(input.length).toBe(1);
        fetch('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==')
            .then(res => res.blob())
            .then(blob => {
                const file = new File([blob], "image", { type: "image/png" });
                Simulate.change(input[0], { target: { files: [file] } });
            });
    });
    it('should clear the thumbnail when clicking on the trash button', (done) => {
        ReactDOM.render(<DetailsThumbnail
            editing
            thumbnail={'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='}
            onChange={(value) => {
                try {
                    expect(value).toBe('');
                } catch (e) {
                    done(e);
                }
                done();
            }}
        />, document.getElementById('container'));
        const detailsThumbnail = document.querySelector('.ms-details-thumbnail');
        expect(detailsThumbnail).toBeTruthy();
        const buttons = detailsThumbnail.querySelectorAll('button');
        expect(buttons.length).toBe(2);
        Simulate.click(buttons[1]);
    });
    it('should upload the documented 300x180 thumbnail unchanged', (done) => {
        const canvas = document.createElement('canvas');
        canvas.width = 300;
        canvas.height = 180;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ff0000';
        ctx.fillRect(0, 0, 300, 180);
        ctx.fillStyle = '#000000';
        ctx.fillText('Text near the top edge', 0, 10);
        const original = canvas.toDataURL('image/png');
        ReactDOM.render(<DetailsThumbnail
            editing
            onChange={(data) => {
                try {
                    expect(data).toBe(original);
                    done();
                } catch (e) {
                    done(e);
                }
            }}
        />, document.getElementById('container'));
        fetch(original).then(res => res.blob()).then(blob => {
            Simulate.change(document.querySelector('input'), {
                target: { files: [new File([blob], 'thumbnail.png', { type: 'image/png' })] }
            });
        }).catch(done);
    });
    it('should display upload errors and clear them on a successful retry', (done) => {
        const original = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
        ReactDOM.render(<DetailsThumbnail
            editing
            onChange={() => {
                try {
                    expect(document.querySelector('.alert-danger')).toBeFalsy();
                    done();
                } catch (e) {
                    done(e);
                }
            }}
        />, document.getElementById('container'));
        Simulate.change(document.querySelector('input'), {
            target: { files: [new File(['invalid image'], 'invalid.png', { type: 'image/png' })] }
        });
        waitFor(() => expect(document.querySelector('.alert-danger')).toBeTruthy())
            .then(() => fetch(original)).then(res => res.blob()).then(blob => {
                Simulate.change(document.querySelector('input'), {
                    target: { files: [new File([blob], 'thumbnail.png', { type: 'image/png' })] }
                });
            }).catch(done);
    });
    it('should clear upload errors when leaving and reopening edit mode', () => {
        const container = document.getElementById('container');
        const onChange = expect.createSpy();
        act(() => {
            ReactDOM.render(<DetailsThumbnail editing onChange={onChange} />, container);
        });
        act(() => {
            Simulate.change(document.querySelector('input'), {
                target: { files: [new File(['unsupported file'], 'invalid.txt', { type: 'text/plain' })] }
            });
        });
        expect(document.querySelector('.alert-danger')).toBeTruthy();

        act(() => {
            ReactDOM.render(<DetailsThumbnail editing={false} onChange={onChange} />, container);
        });
        expect(document.querySelector('.alert-danger')).toBeFalsy();
        act(() => {
            ReactDOM.render(<DetailsThumbnail editing onChange={onChange} />, container);
        });
        expect(document.querySelector('.alert-danger')).toBeFalsy();
        expect(document.querySelector('input')).toBeTruthy();
        expect(onChange).toNotHaveBeenCalled();
    });
    it('should render the thumbnail in editing if the attributes THUMBNAIL_DATA_KEY is available', () => {
        ReactDOM.render(<DetailsThumbnail
            thumbnail={undefined}
            resource={{
                attributes: {
                    [THUMBNAIL_DATA_KEY]: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
                }
            }}
        />, document.getElementById('container'));
        const detailsThumbnail = document.querySelector('.ms-details-thumbnail');
        const img = detailsThumbnail.querySelector('img');
        expect(img.getAttribute('src')).toBe('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==');
    });
});
