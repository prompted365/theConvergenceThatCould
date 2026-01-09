extern "C" {
    pub fn stdp_update(
        pre: *const f32,
        post: *const f32,
        weights: *mut f32,
        n: i32,
        tau_plus: f32,
        tau_minus: f32,
        a_plus: f32,
        a_minus: f32,
    );
}
