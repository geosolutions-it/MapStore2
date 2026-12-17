/*
 * Copyright 2020, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import React from 'react';
import ReactDOM from 'react-dom';
import expect from 'expect';
import Thumbnail from '../Thumbnail';
import { Simulate } from 'react-dom/test-utils';

describe('Thumbnail component', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });
    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById("container"));
        document.body.innerHTML = '';
        setTimeout(done);
    });
    it('should render with default', () => {
        ReactDOM.render(<Thumbnail/>, document.getElementById("container"));
        const container = document.getElementById('container');
        expect(container.querySelector('.dropzone-thumbnail-container')).toBeTruthy();
    });
    it('should trigger update', (done) => {
        ReactDOM.render(<Thumbnail
            onUpdate={(data) =>{
                try {
                    expect(data).toBeTruthy();
                } catch (e) {
                    done(e);
                }
                done();
            }}
        />, document.getElementById("container"));
        const container = document.getElementById('container');
        expect(container.querySelector('.ms-thumbnail-dropzone')).toBeTruthy();

        const file = new Blob([null], { type: 'image/png' });
        const input = document.querySelector('input');
        Simulate.drop(input, { dataTransfer: { files: [file] } });

        const loadingNode = document.querySelector('.ms-loading');
        expect(loadingNode).toBeTruthy();
    });
    [undefined, { preserveAspectRatio: true }].forEach(thumbnailOptions => {
        it(`should reject unsupported files without reading or loading them ${thumbnailOptions ? 'with optimization' : 'by default'}`, () => {
            const onError = expect.createSpy();
            const onUpdate = expect.createSpy();
            const readFile = expect.spyOn(FileReader.prototype, 'readAsDataURL').andCallThrough();
            try {
                ReactDOM.render(<Thumbnail
                    thumbnailOptions={thumbnailOptions}
                    onError={onError}
                    onUpdate={onUpdate}
                />, document.getElementById('container'));
                const file = new Blob(['unsupported file'], { type: 'text/plain' });
                Simulate.drop(document.querySelector('input'), { dataTransfer: { files: [file] } });

                expect(onError).toHaveBeenCalledWith(['FORMAT'], [file]);
                expect(onUpdate).toNotHaveBeenCalled();
                expect(readFile).toNotHaveBeenCalled();
                expect(document.querySelector('.ms-loading')).toBeFalsy();
                expect(document.querySelector('input')).toBeTruthy();
            } finally {
                readFile.restore();
            }
        });
    });
    it('should allow a valid upload after rejecting an unsupported file', (done) => {
        const original = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVQYV2NgAAIAAAUAAarVyFEAAAAASUVORK5CYII=';
        const onError = expect.createSpy();
        ReactDOM.render(<Thumbnail
            thumbnailOptions={{ preserveAspectRatio: true }}
            onError={onError}
            onUpdate={(data) => {
                try {
                    expect(data).toBe(original);
                    expect(onError.calls.length).toBe(1);
                    expect(document.querySelector('.ms-loading')).toBeFalsy();
                    done();
                } catch (e) {
                    done(e);
                }
            }}
        />, document.getElementById('container'));
        const unsupported = new File(['unsupported file'], 'invalid.txt', { type: 'text/plain' });
        Simulate.change(document.querySelector('input'), { target: { files: [unsupported] } });
        expect(onError).toHaveBeenCalledWith(['FORMAT'], [unsupported]);
        expect(document.querySelector('.ms-loading')).toBeFalsy();

        fetch(original).then(res => res.blob()).then(blob => {
            Simulate.change(document.querySelector('input'), {
                target: { files: [new File([blob], 'thumbnail.png', { type: 'image/png' })] }
            });
        }).catch(done);
    });
    it('should pass the byte limit to image optimization before validating the result', (done) => {
        const canvas = document.createElement('canvas');
        canvas.width = 300;
        canvas.height = 180;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ff0000';
        ctx.fillRect(0, 0, 300, 180);
        ReactDOM.render(<Thumbnail
            maxFileSize={500}
            thumbnailOptions={{ preserveAspectRatio: true, width: 300, height: 180 }}
            onError={error => done(new Error(JSON.stringify(error)))}
            onUpdate={(data) => {
                try {
                    expect(atob(data.split(',')[1]).length < 500).toBe(true);
                    done();
                } catch (e) {
                    done(e);
                }
            }}
        />, document.getElementById('container'));
        canvas.toBlob(blob => {
            expect(blob.size > 500).toBe(true);
            Simulate.change(document.querySelector('input'), {
                target: { files: [new File([blob], 'thumbnail.png', { type: 'image/png' })] }
            });
        });
    });
    it('should keep the existing fixed-canvas behavior unless optimization is enabled', (done) => {
        const src = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVQYV2NgAAIAAAUAAarVyFEAAAAASUVORK5CYII=';
        ReactDOM.render(<Thumbnail
            thumbnailOptions={{ width: 64, height: 32, contain: false, type: 'image/jpeg' }}
            onUpdate={(data) => {
                const img = new Image();
                img.onload = () => {
                    try {
                        expect(img.naturalWidth).toBe(64);
                        expect(img.naturalHeight).toBe(32);
                        expect(data.startsWith('data:image/jpeg;')).toBe(true);
                        done();
                    } catch (e) {
                        done(e);
                    }
                };
                img.onerror = done;
                img.src = data;
            }}
        />, document.getElementById('container'));
        fetch(src).then(res => res.blob()).then(blob => {
            Simulate.change(document.querySelector('input'), {
                target: { files: [new File([blob], 'thumbnail.png', { type: 'image/png' })] }
            });
        }).catch(done);
    });
    it('should trigger remove', (done) => {
        ReactDOM.render(<Thumbnail
            thumbnail="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVQYV2NgAAIAAAUAAarVyFEAAAAASUVORK5CYII="
            onRemove={(arg) =>{
                try {
                    expect(arg).toBeFalsy();
                } catch (e) {
                    done(e);
                }
                done();
            }}
        />, document.getElementById("container"));
        const container = document.getElementById('container');
        expect(container.querySelector('.ms-thumbnail-dropzone')).toBeTruthy();

        const removeNode = document.querySelector('.btn');
        expect(removeNode).toBeTruthy();
        Simulate.click(removeNode);
        const loadingNode = document.querySelector('.ms-loading');
        expect(loadingNode).toBeTruthy();
    });
});
