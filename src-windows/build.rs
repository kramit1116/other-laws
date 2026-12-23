// The web build is embedded in the program, so make cargo notice when it changes.
fn main() {
    println!("cargo:rerun-if-changed=../dist");
}
