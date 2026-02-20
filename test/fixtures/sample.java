package com.example;

public class Calculator {
    public Calculator() {}

    public int add(int a, int b) {
        return a + b;
    }

    public static int mul(int a, int b) {
        return a * b;
    }

    class Inner {
        int sub(int a, int b) {
            return a - b;
        }
    }
}
