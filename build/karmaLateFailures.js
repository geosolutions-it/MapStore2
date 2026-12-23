/**
 * Sends to karma the failures that mocha raises after the end of a test.
 *
 * karma-mocha sends the result of a test on the `test end` event of mocha, and on the `fail` event
 * it only stores the error in the test. So a `fail` emitted after `test end` (an error thrown later
 * by a callback of the test, or a second call to `done`) never reaches karma, and the run ends as successful.
 * karma-mocha is archived and has no option for this,
 * see https://github.com/karma-runner/karma-mocha/issues/227.
 *
 * This wraps the `run` method of the mocha runner, to send each of those failures to karma
 * as an additional failed result, named after the test with the suffix "(failed after its end)".
 */
(function(karma, Mocha) {
    const run = Mocha.Runner.prototype.run;
    Mocha.Runner.prototype.run = function(...args) {
        const reported = new Set();
        this.on('test end', (test) => reported.add(test));
        this.on('fail', (test, error) => {
            if (!reported.has(test)) {
                return;
            }
            const suite = [];
            for (let parent = test.parent; parent && !parent.root; parent = parent.parent) {
                suite.unshift(parent.title);
            }
            const now = Date.now();
            karma.result({
                id: '',
                description: test.title + ' (failed after its end)',
                suite,
                success: false,
                skipped: false,
                pending: false,
                time: 0,
                log: [error && (error.stack || error.message) || String(error)],
                assertionErrors: [],
                startTime: now,
                endTime: now
            });
        });
        return run.apply(this, args);
    };
})(window.__karma__, window.Mocha);
