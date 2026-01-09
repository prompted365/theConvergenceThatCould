#include <math.h>
#include <stddef.h>

void stdp_update(const float* pre, const float* post, float* weights, int n,
                 float tau_plus, float tau_minus, float a_plus, float a_minus) {
    // weights is assumed to be a contiguous matrix [n x n] or [n x m] in row-major;
    // for the POC we treat m==n and operate up to n.
    // In real code, pass both dims; kept simple here for portability.
    for (int i = 0; i < n; ++i) {
        for (int j = 0; j < n; ++j) {
            float dt = post[j] - pre[i];
            float delta = (dt > 0.0f)
                ? a_plus * expf(-dt / tau_plus)
                : -a_minus * expf( dt / tau_minus);
            weights[i * n + j] += delta;
        }
    }
}
