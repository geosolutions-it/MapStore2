/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import expect from 'expect';
import React, { useEffect } from 'react';
import ReactDOM from 'react-dom';
import { useAttributeSync } from '../useAttributeSync';

const TestComponent = ({ filterData, onChangeProp, onEditorChange, selections, interactions, onReady }) => {
    const onChange = useAttributeSync(filterData, onChangeProp, onEditorChange, selections, interactions);

    useEffect(() => {
        onReady(onChange);
    }, [onChange, onReady]);

    return null;
};

describe('useAttributeSync hook', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });

    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById("container"));
        document.body.innerHTML = '';
        setTimeout(done);
    });

    it('should clear applyDimension interactions when the value attribute changes', (done) => {
        const container = document.getElementById('container');
        let onChange;
        const onChangeProp = expect.createSpy();
        const onEditorChange = expect.createSpy();

        ReactDOM.render(
            <TestComponent
                filterData={{
                    id: 'filter-1',
                    data: {
                        valueAttribute: 'name',
                        valueAttributeType: 'string'
                    }
                }}
                onChangeProp={onChangeProp}
                onEditorChange={onEditorChange}
                selections={{}}
                interactions={[
                    {
                        id: 'i-1',
                        targetType: 'applyFilter',
                        source: { nodePath: 'widgets[widget-1].filters[filter-1]' }
                    },
                    {
                        id: 'i-2',
                        targetType: 'applyDimension',
                        plugged: true,
                        source: { nodePath: 'widgets[widget-1].filters[filter-1]' }
                    }
                ]}
                onReady={(handler) => {
                    onChange = handler;
                }}
            />,
            container
        );

        setTimeout(() => {
            onChange('data.valueAttribute', 'population');

            expect(onChangeProp.calls[0].arguments).toEqual(['data.valueAttribute', 'population']);
            expect(onEditorChange.calls[0].arguments[0]).toBe('interactions');
            expect(onEditorChange.calls[0].arguments[1]).toEqual([
                {
                    id: 'i-1',
                    targetType: 'applyFilter',
                    source: { nodePath: 'widgets[widget-1].filters[filter-1]' }
                },
                {
                    id: 'i-2',
                    targetType: 'applyDimension',
                    plugged: false,
                    source: { nodePath: 'widgets[widget-1].filters[filter-1]' }
                }
            ]);
            expect(onEditorChange.calls[1].arguments[0]).toBe('selections');
            done();
        }, 0);
    });

    describe('dimension interactions when the filter becomes an interval or stops being one', () => {
        const source = { nodePath: 'widgets[widget-1].filters[filter-1]' };
        const layerTime = { id: 'i-1', targetType: 'applyDimension', plugged: true, source, target: { nodePath: 'widgets[map-1].maps[m-1].layers[l-1].params.time' } };
        const timeline = { id: 'i-2', targetType: 'applyDimension', plugged: true, source, target: { nodePath: 'map.time' } };
        const layerFilter = { id: 'i-3', targetType: 'applyFilter', plugged: true, source, target: { nodePath: 'widgets[table-1]' } };
        const LIST = { dataSource: 'features', valuesFrom: 'grouped' };
        const INTERVAL = { dataSource: 'userDefined', userDefinedType: 'continuousInterval' };
        // returns the interactions written after the change, or `null` when they are left as they are
        const change = (data, key, value, done, check) => {
            let onChange;
            const onEditorChange = expect.createSpy();
            ReactDOM.render(
                <TestComponent
                    filterData={{ id: 'filter-1', data: { valueAttribute: 'year', valueAttributeType: 'date-time', ...data } }}
                    onChangeProp={() => {}}
                    onEditorChange={onEditorChange}
                    selections={{}}
                    interactions={[layerTime, timeline, layerFilter]}
                    onReady={(handler) => {
                        onChange = handler;
                    }}
                />,
                document.getElementById('container')
            );
            setTimeout(() => {
                onChange(key, value);
                const call = onEditorChange.calls.find(({ arguments: [name] }) => name === 'interactions');
                check(call ? call.arguments[1] : null);
                done();
            }, 0);
        };
        const UNPLUGGED = [{ ...layerTime, plugged: false }, { ...timeline, plugged: false }, layerFilter];
        it('disconnects every dimension when the type becomes a continuous interval', (done) => {
            change({ dataSource: 'userDefined', userDefinedType: 'filterList' }, 'data.userDefinedType', 'continuousInterval', done,
                (interactions) => expect(interactions).toEqual(UNPLUGGED));
        });
        it('disconnects every dimension when the data source goes back to a continuous interval', (done) => {
            change({ dataSource: 'features', userDefinedType: 'continuousInterval' }, 'data.dataSource', 'userDefined', done,
                (interactions) => expect(interactions).toEqual(UNPLUGGED));
        });
        it('disconnects every dimension when the filter stops being an interval', (done) => {
            change(INTERVAL, 'data.dataSource', 'features', done,
                (interactions) => expect(interactions).toEqual(UNPLUGGED));
        });
        it('leaves the dimensions connected when a list stays a list', (done) => {
            change(LIST, 'data.dataSource', 'userDefined', done,
                (interactions) => expect(interactions).toBe(null));
        });
    });
});
