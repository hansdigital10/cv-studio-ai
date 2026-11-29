import React from "react";
import { CustomerDataForm } from "@/components/customers/CustomerDataForm";

export default function NewOrderPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">New CV Order</h1>
        <p className="text-sm text-slate-500">
          Create a customer order via AI document extraction or manual structured input.
        </p>
      </div>
      <CustomerDataForm isNew />
    </div>
  );
}
