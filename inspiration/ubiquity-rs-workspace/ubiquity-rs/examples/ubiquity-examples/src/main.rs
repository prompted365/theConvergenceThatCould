fn main() {
    println!("Equivariance demo ok? {}", ubiquity_bench::equivariance_demo());
    let (r1, r2) = ubiquity_bench::tn_compress_demo();
    println!("TN compress demo ranks: U cols = {}, V rows = {}", r1, r2);
}
