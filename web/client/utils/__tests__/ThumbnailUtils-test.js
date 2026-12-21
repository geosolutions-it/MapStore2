/*
 * Copyright 2020, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import expect from 'expect';
import {
    createBase64Thumbnail,
    createOptimizedThumbnail,
    getVideoThumbnail
} from '../ThumbnailUtils';

const createSource = (width, height, type = 'image/png', noise = false) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (noise) {
        const pixels = ctx.createImageData(width, height);
        let seed = 12345;
        for (let i = 0; i < pixels.data.length; i++) {
            seed = seed * 16807 % 2147483647;
            pixels.data[i] = i % 4 === 3 ? 255 : seed % 256;
        }
        ctx.putImageData(pixels, 0, 0);
    } else {
        ctx.fillStyle = '#ff0000';
        ctx.fillRect(0, 0, width / 4, height / 4);
        ctx.fillStyle = '#0000ff';
        ctx.fillRect(width * 3 / 4, height * 3 / 4, width / 4, height / 4);
    }
    return canvas.toDataURL(type, 1);
};

const loadImage = (src) => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
});

describe('ThumbnailUtils', () => {

    describe('createOptimizedThumbnail', () => {
        it('preserves the original 300x180 PNG below 500 KB without cropping, encoding or upscaling', () => {
            const src = createSource(300, 180);
            return createOptimizedThumbnail(src).then(({ data, size }) => {
                expect(data).toBe(src);
                expect(size).toBe(atob(src.split(',')[1]).length);
                return loadImage(data);
            }).then(img => {
                expect(img.naturalWidth).toBe(300);
                expect(img.naturalHeight).toBe(180);
            });
        });

        it('preserves small JPEG images unchanged', () => {
            const src = createSource(30, 18, 'image/jpeg');
            return createOptimizedThumbnail(src).then(({ data }) => expect(data).toBe(src));
        });

        it('measures decoded bytes rather than base64 characters for the 500 KB limit', () => {
            const original = createSource(300, 180);
            // PNG decoders ignore trailing data, like additional metadata in an uploaded file.
            const src = 'data:image/png;base64,' + btoa(atob(original.split(',')[1]) + ' '.repeat(400000));
            expect(src.length > 500000).toBe(true);
            return createOptimizedThumbnail(src).then(({ data, size }) => {
                expect(data).toBe(src);
                expect(size < 500000).toBe(true);
            });
        });

        it('retains both image edges and PNG transparency when reducing dimensions', () => {
            return createOptimizedThumbnail(createSource(600, 360)).then(({ data }) => {
                expect(data.startsWith('data:image/png;')).toBe(true);
                return loadImage(data);
            }).then(img => {
                expect(img.naturalWidth).toBe(300);
                expect(img.naturalHeight).toBe(180);
                const canvas = document.createElement('canvas');
                canvas.width = 300;
                canvas.height = 180;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0);
                expect(Array.from(ctx.getImageData(0, 0, 1, 1).data)).toEqual([255, 0, 0, 255]);
                expect(Array.from(ctx.getImageData(299, 179, 1, 1).data)).toEqual([0, 0, 255, 255]);
                expect(ctx.getImageData(150, 90, 1, 1).data[3]).toBe(0);
            });
        });

        [
            { width: 180, height: 300, expectedWidth: 108, expectedHeight: 180 },
            { width: 600, height: 600, expectedWidth: 180, expectedHeight: 180 },
            { width: 1200, height: 100, expectedWidth: 300, expectedHeight: 25 }
        ].forEach(({ width, height, expectedWidth, expectedHeight }) => {
            it(`fits a ${width}x${height} image within both bounds without padding`, () => {
                return createOptimizedThumbnail(createSource(width, height))
                    .then(({ data }) => loadImage(data))
                    .then(img => {
                        expect(img.naturalWidth).toBe(expectedWidth);
                        expect(img.naturalHeight).toBe(expectedHeight);
                    });
            });
        });

        it('compresses a JPEG that exceeds only the byte limit without reducing its dimensions', () => {
            const src = createSource(300, 180, 'image/jpeg', true);
            return createOptimizedThumbnail(src, { maxFileSize: 45000 }).then(({ data, size }) => {
                expect(atob(src.split(',')[1]).length > 45000).toBe(true);
                expect(data.startsWith('data:image/jpeg;')).toBe(true);
                expect(size < 45000).toBe(true);
                return loadImage(data);
            }).then(img => {
                expect(img.naturalWidth).toBe(300);
                expect(img.naturalHeight).toBe(180);
            });
        });

        it('reduces an oversized PNG proportionally when quality compression is unavailable', () => {
            return createOptimizedThumbnail(createSource(300, 180, 'image/png', true), { maxFileSize: 20000 })
                .then(({ data, size }) => {
                    expect(size < 20000).toBe(true);
                    expect(data.startsWith('data:image/png;')).toBe(true);
                    return loadImage(data);
                }).then(img => {
                    expect(img.naturalWidth < 300).toBe(true);
                    expect(Math.abs(img.naturalWidth - img.naturalHeight * 5 / 3) < 2).toBe(true);
                });
        });

        it('keeps output strictly below the byte limit, including at the boundary', () => {
            const src = createSource(300, 180);
            const maxFileSize = atob(src.split(',')[1]).length;
            return createOptimizedThumbnail(src, { maxFileSize }).then(({ size }) => {
                expect(size < maxFileSize).toBe(true);
            });
        });

        it('rejects an image that cannot fit the byte limit', () => {
            return createOptimizedThumbnail(createSource(1, 1), { maxFileSize: 1 })
                .then(() => { throw new Error('Expected a size error'); }, error => {
                    expect(error).toEqual(['SIZE']);
                });
        });

        it('rejects invalid images', () => {
            return createOptimizedThumbnail('data:image/png;base64,aW52YWxpZA==')
                .then(() => { throw new Error('Expected a format error'); }, error => {
                    expect(error).toEqual(['FORMAT']);
                });
        });
    });

    it('createBase64Thumbnail', (done) => {
        createBase64Thumbnail('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVQYV2NgAAIAAAUAAarVyFEAAAAASUVORK5CYII='/* png 1px x 1px */, {
            width: 64,
            height: 64,
            contain: false,
            type: 'image/jpeg',
            quality: 0.5
        })
            .then((data) => {
                try {
                    expect(data.match('image/jpeg')).toBeTruthy();
                    const img = new Image();
                    img.onload = () => {
                        expect(img.naturalWidth).toBe(64);
                        expect(img.naturalHeight).toBe(64);
                        done();
                    };
                    img.src = data;
                } catch (e) {
                    done(e);
                }
            });
    });
    it('getVideoThumbnail youtube', (done) => {
        getVideoThumbnail('https://www.youtube.com/watch?v=testIdentif')
            .then((data) => {
                try {
                    expect(data).toBe('http://img.youtube.com/vi/testIdentif/sddefault.jpg');
                } catch (e) {
                    done(e);
                }
                done();
            })
            .catch(e => done(e));
    });
});
