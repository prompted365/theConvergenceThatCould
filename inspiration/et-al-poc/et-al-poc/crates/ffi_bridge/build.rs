fn main() {
    cc::Build::new()
        .file("src/libstdp.c")
        .compile("libstdp.a");
}
