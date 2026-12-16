/**
 * karma-mocha sends the result of a test to karma when the test ends.
 * A failure that mocha raises after that moment (an error thrown later by a callback of the test,
 * or a second call to `done`) is never sent, so karma would end the run as successful.
 * This sends each of those failures to karma as an additional failed result.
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
